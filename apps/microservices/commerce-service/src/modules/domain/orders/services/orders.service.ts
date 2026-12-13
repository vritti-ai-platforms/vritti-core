import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import Decimal from '@vritti/api-sdk/decimal';
import { and, desc } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import {
  inventoryItemLots,
  inventoryItemSerials,
  inventoryItems,
  locations,
  type NewOrder,
  type Order,
  OrderPaymentStatusValues,
  type OrderShipmentStatus,
  OrderShipmentStatusValues,
  type OrderSource,
  OrderSourceValues,
  type OrderStatus,
  OrderStatusValues,
  type OrderType,
  OrderTypeValues,
  orderItems,
  orders,
  variantLabel,
} from '@/db/schema';
import { OrderDetailDto, OrderDto, OrderItemDto } from '../dto/entity/order.dto';
import { OrderCountsDto } from '../dto/entity/order-counts.dto';
import { OrderNotPackedRowDto } from '../dto/entity/order-not-packed-row.dto';
import type { CreateOrderDto, CreateOrderItemDto } from '../dto/request/create-order.dto';
import type { CheckoutOrderInput, CodOrderInput, PaidOrderInput } from '../dto/request/paid-order-input.dto';
import { isOpenToStaff } from '../order-flow';
import {
  BEFORE_FULFILLMENT_STATUSES,
  CANCELLED_STATUSES,
  COURIER_DRIVEN_STATUSES,
  COURIER_REPORTED_STATUSES,
  HOLDABLE_STATUSES,
  ORDER_STATUS_TRANSITIONS,
  SHIPMENT_ORDER_EFFECT,
  SHIPMENT_REQUIRES_ORDER,
  SHIPMENT_STATUS_TRANSITIONS,
} from '../order-transitions';
import {
  notPackedLeftQuantity,
  notPackedWalkingOrder,
  OrdersDomainRepository,
} from '../repositories/orders.repository';

@Injectable()
export class OrdersDomainService {
  private readonly logger = new Logger(OrdersDomainService.name);

  private static readonly FIELD_MAP: FieldMap = {
    orderNumber: { column: orders.orderNumber, type: 'string' },
    status: { column: orders.status, type: 'string' },
    shipmentStatus: { column: orders.shipmentStatus, type: 'string' },
    paymentStatus: { column: orders.paymentStatus, type: 'string' },
    channel: { column: orders.channel, type: 'string' },
    type: { column: orders.type, type: 'string' },
  };
  private static readonly NOT_PACKED_SEARCH_FIELD_MAP: FieldMap = {
    name: { column: inventoryItems.name, type: 'string' },
    sku: { column: inventoryItems.sku, type: 'string' },
    lineName: { column: orderItems.name, type: 'string' },
    lotNumber: { column: inventoryItemLots.lotNumber, type: 'string' },
    serialNumber: { column: inventoryItemSerials.serialNumber, type: 'string' },
  };
  private static readonly NOT_PACKED_SORT_FIELD_MAP: FieldMap = {
    name: { column: inventoryItems.name, type: 'string' },
    locationName: { column: locations.name, type: 'string' },
    leftQuantity: { column: notPackedLeftQuantity, type: 'number' },
  };

  constructor(private readonly repository: OrdersDomainRepository) {}

  // Creates a new order with items, denormalizing catalog data and each variant's bill of materials. Priced in the
  // store's currency, which the caller reads from the request's site context
  async create(data: CreateOrderDto, currencyCode: string): Promise<OrderDto> {
    const orderNumber = await this.repository.generateOrderNumber();

    // Build order items using the variant's own price
    const { itemRows, subtotal, taxAmount } = await this.buildOrderItems(data.items);

    const serviceCharge = new Decimal(data.serviceCharge ?? 0);
    const deliveryCharge = new Decimal(data.deliveryCharge ?? 0);
    const discountAmount = new Decimal(data.discountAmount ?? 0);
    const totalAmount = subtotal.plus(taxAmount).plus(serviceCharge).plus(deliveryCharge).minus(discountAmount);

    const entity = await this.repository.create({
      orderNumber,
      type: data.type as OrderType,
      channel: data.channel as OrderSource,
      shipmentStatus: initialShipmentStatus(data.type as OrderType),
      // Staff place it without a payment recorded against it
      paymentStatus: OrderPaymentStatusValues.COD,
      customerId: data.customerId,
      customerName: data.customerName,
      customerPhone: data.customerPhone,
      // A plain copy: the validated input is a class instance
      shipmentAddress: data.shipmentAddress ? { ...data.shipmentAddress } : null,
      shipmentPincode: data.shipmentAddress?.pincode ?? null,
      notes: data.notes,
      currencyCode,
      subtotal: toMinorBigInt(subtotal),
      taxAmount: toMinorBigInt(taxAmount),
      serviceCharge: toMinorBigInt(serviceCharge),
      deliveryCharge: toMinorBigInt(deliveryCharge),
      discountAmount: toMinorBigInt(discountAmount),
      totalAmount: toMinorBigInt(totalAmount),
    });

    const items = await this.repository.createItems(
      itemRows.map((item) => ({
        orderId: entity.id,
        offeringId: item.offeringId,
        offeringVariantId: item.offeringVariantId,
        name: item.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        taxRate: item.taxRate.toNumber(),
        taxAmount: toMinorBigInt(item.taxAmount),
        subtotal: toMinorBigInt(item.subtotal),
        total: toMinorBigInt(item.total),
        notes: item.notes ?? null,
      })),
    );
    await this.repository.createItemComponents(items.map((item) => item.id));

    this.logger.log(`Created order: ${entity.orderNumber} (${entity.id})`);
    return OrderDto.from(entity);
  }

  // Opens an online order already paid for — what a converted checkout becomes at one store. The store's queue sees it
  // from the moment the money landed
  async createPaid(input: PaidOrderInput): Promise<Order> {
    const entity = await this.createFromCheckout(input, {
      paymentStatus: OrderPaymentStatusValues.PAID,
      paymentIntentId: input.paymentIntentId,
      // The store's queue orders by placement — a paid checkout becomes an order when the money lands
      placedAt: input.paidAt,
      needsReview: input.needsReview,
    });
    this.logger.log(
      `Order ${entity.orderNumber} (${entity.id}) placed paid from checkout ${input.checkoutId} — ${entity.subtotal} ${input.currencyCode}`,
    );
    return entity;
  }

  // Opens an online order to be paid in cash at delivery — one store's share of a checkout placed as cash on delivery
  async createCod(input: CodOrderInput): Promise<Order> {
    const entity = await this.createFromCheckout(input, {
      paymentStatus: OrderPaymentStatusValues.COD,
      paymentIntentId: null,
      placedAt: input.placedAt,
      needsReview: false,
    });
    this.logger.log(
      `Order ${entity.orderNumber} (${entity.id}) placed as cash on delivery from checkout ${input.checkoutId} — ${entity.subtotal} ${input.currencyCode}`,
    );
    return entity;
  }

  // Moves the order to a status staff may set by hand. A paused order only takes a cancellation, and on a shipped
  // order the hand-over and the delivery are the courier's to report through the shipment status
  async updateStatus(id: string, status: OrderStatus): Promise<OrderDto> {
    const existing = await this.requireOrder(id);
    if (existing.onHold && !CANCELLED_STATUSES.includes(status)) throw onHold();

    if (!ORDER_STATUS_TRANSITIONS[existing.status].includes(status)) {
      throw new BadRequestException({
        label: 'Status Change Not Allowed',
        detail: `An order that is ${existing.status} cannot be moved to ${status}.`,
      });
    }
    if (existing.shipmentStatus && COURIER_DRIVEN_STATUSES.includes(status)) {
      throw new BadRequestException({
        label: 'Set By The Delivery',
        detail: 'This order is shipped. Update its shipment status and the order follows it.',
      });
    }

    if (existing.shipmentStatus && !isOpenToStaff(status, existing.shipmentStatus)) {
      throw new BadRequestException({
        label: 'Status Change Not Allowed',
        detail:
          status === OrderStatusValues.CANCELLED_AFTER_FULFILLMENT
            ? 'This order has been delivered. Start a return instead of cancelling it.'
            : 'A return can start only after the order has been delivered.',
      });
    }

    const patch = this.statusPatch(existing, await this.resolveHandOver(existing.id, status));
    // Cancelling the order cancels a shipment the courier never collected
    if (status === OrderStatusValues.CANCELLED_BEFORE_FULFILLMENT && existing.shipmentStatus) {
      patch.shipmentStatus = OrderShipmentStatusValues.CANCELLED;
    }
    const entity = await this.repository.update(existing.id, patch);
    this.logger.log(`Order ${entity.orderNumber} status ${existing.status} -> ${entity.status}`);
    return OrderDto.from(entity);
  }

  // Moves the shipment to its next shipment status, and the order with it where the status says so — in transit
  // fulfils it, delivered delivers it, a return to origin returns it
  async updateShipmentStatus(id: string, shipmentStatus: OrderShipmentStatus): Promise<OrderDto> {
    const existing = await this.requireOrder(id);
    if (!existing.shipmentStatus) {
      throw new BadRequestException({
        label: 'Not A Delivery Order',
        detail: 'This order is not shipped, so it has no shipment status. Change the order status instead.',
      });
    }
    if (existing.onHold && shipmentStatus !== OrderShipmentStatusValues.CANCELLED) throw onHold();

    if (!SHIPMENT_STATUS_TRANSITIONS[existing.shipmentStatus].includes(shipmentStatus)) {
      throw new BadRequestException({
        label: 'Status Change Not Allowed',
        detail: `A shipment that is ${existing.shipmentStatus} cannot be moved to ${shipmentStatus}.`,
      });
    }
    const requiredStatus = SHIPMENT_REQUIRES_ORDER[shipmentStatus];
    if (requiredStatus && existing.status !== requiredStatus) {
      throw new BadRequestException({
        label: 'Order Not Ready',
        detail: `The order must be ${requiredStatus} before its shipment can be moved to ${shipmentStatus}.`,
      });
    }

    const effect = SHIPMENT_ORDER_EFFECT[shipmentStatus];
    const patch: Partial<NewOrder> =
      effect?.from.includes(existing.status) === true
        ? this.statusPatch(existing, await this.resolveHandOver(existing.id, effect.to))
        : {};
    patch.shipmentStatus = shipmentStatus;
    if (shipmentStatus === OrderShipmentStatusValues.DELIVERED) Object.assign(patch, this.deliveredPatch(existing));

    const entity = await this.repository.update(existing.id, patch);
    this.logger.log(
      `Order ${entity.orderNumber} delivery ${existing.shipmentStatus} -> ${shipmentStatus} (order ${entity.status})`,
    );
    return OrderDto.from(entity);
  }

  // Sets the shipment status to what the courier reports, whichever status the order's shipment stood on: a courier
  // may skip a step, and its word is taken as it comes. The first report that it has the parcel fulfils an order
  // still waiting in the store, and a delivery delivers it. Null when there is nothing to do: the status is not
  // one a courier reports, the order is not shipped or waits for no courier, or it already stands there
  async applyCourierStatus(id: string, shipmentStatus: OrderShipmentStatus): Promise<OrderDto | null> {
    const existing = await this.requireOrder(id);
    if (!COURIER_REPORTED_STATUSES.includes(shipmentStatus)) return null;
    if (
      !existing.shipmentStatus ||
      existing.shipmentStatus === OrderShipmentStatusValues.NOT_SHIPPED ||
      existing.shipmentStatus === OrderShipmentStatusValues.CANCELLED ||
      existing.shipmentStatus === shipmentStatus
    ) {
      return null;
    }

    const patch: Partial<NewOrder> = BEFORE_FULFILLMENT_STATUSES.includes(existing.status)
      ? this.statusPatch(existing, await this.resolveHandOver(existing.id, OrderStatusValues.FULFILLED))
      : {};
    patch.shipmentStatus = shipmentStatus;
    if (shipmentStatus === OrderShipmentStatusValues.DELIVERED && !existing.deliveredAt) {
      Object.assign(patch, this.deliveredPatch(existing));
    }

    const entity = await this.repository.update(existing.id, patch);
    this.logger.log(
      `Order ${entity.orderNumber} shipment ${existing.shipmentStatus} -> ${shipmentStatus} by courier (order ${entity.status})`,
    );
    return OrderDto.from(entity);
  }

  // Pauses an order that still waits or is being packed; nothing moves until the hold is lifted
  async hold(id: string, reason: string): Promise<OrderDto> {
    const existing = await this.requireOrder(id);
    if (existing.onHold) {
      throw new ConflictException({ label: 'Already On Hold', detail: 'This order is already on hold.' });
    }
    if (!HOLDABLE_STATUSES.includes(existing.status)) {
      throw new BadRequestException({
        label: 'Cannot Hold Order',
        detail: 'Only an order that has not been handed over can be put on hold.',
      });
    }
    const entity = await this.repository.update(id, { onHold: true, holdReason: reason });
    this.logger.log(`Order ${entity.orderNumber} put on hold`);
    return OrderDto.from(entity);
  }

  // Lifts the hold; the order carries on from the status it was paused at
  async releaseHold(id: string): Promise<OrderDto> {
    const existing = await this.requireOrder(id);
    if (!existing.onHold) {
      throw new ConflictException({ label: 'Not On Hold', detail: 'This order is not on hold.' });
    }
    const entity = await this.repository.update(id, { onHold: false, holdReason: null });
    this.logger.log(`Order ${entity.orderNumber} hold lifted`);
    return OrderDto.from(entity);
  }

  // Inserts one store's order of a checkout with its lines as frozen and each line's bill of materials as it stands now,
  // numbered in the store's sequence
  private async createFromCheckout(
    input: CheckoutOrderInput,
    payment: Pick<NewOrder, 'paymentStatus' | 'paymentIntentId' | 'placedAt' | 'needsReview'>,
  ): Promise<Order> {
    const lines = input.lines.map((line) => ({ ...line, lineTotal: line.unitPrice * BigInt(line.quantity) }));
    const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0n);

    return this.repository.transaction(async () => {
      const orderNumber = await this.repository.generateOrderNumber();
      const order = await this.repository.create({
        orderNumber,
        type: input.type,
        channel: OrderSourceValues.ONLINE,
        status: OrderStatusValues.UNFULFILLED,
        shipmentStatus: initialShipmentStatus(input.type),
        paymentStatus: payment.paymentStatus,
        partyId: input.partyId,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        shipmentAddress: input.shipmentAddress,
        shipmentPincode: input.shipmentAddress?.pincode ?? null,
        notes: input.notes,
        checkoutId: input.checkoutId,
        currencyCode: input.currencyCode,
        subtotal,
        taxAmount: 0n,
        serviceCharge: 0n,
        deliveryCharge: 0n,
        discountAmount: 0n,
        totalAmount: subtotal,
        paymentIntentId: payment.paymentIntentId,
        placedAt: payment.placedAt,
        needsReview: payment.needsReview,
      });

      const items = await this.repository.createItems(
        lines.map((line) => ({
          orderId: order.id,
          offeringId: line.offeringId,
          offeringVariantId: line.offeringVariantId,
          name: line.name,
          code: line.code,
          quantity: line.quantity,
          unitPrice: line.unitPrice,
          taxRate: 0,
          taxAmount: 0n,
          subtotal: line.lineTotal,
          total: line.lineTotal,
        })),
      );
      await this.repository.createItemComponents(items.map((item) => item.id));
      return order;
    });
  }

  private async requireOrder(id: string): Promise<Order> {
    const existing = await this.repository.findById(id);
    if (!existing) throw new NotFoundException('Order not found.');
    return existing;
  }

  // A hand-over that leaves part of a line behind — stock ran short when it was packed — makes the order partially
  // fulfilled. Any other status passes through unchanged
  private async resolveHandOver(orderId: string, status: OrderStatus): Promise<OrderStatus> {
    if (status !== OrderStatusValues.FULFILLED) return status;
    const items = await this.repository.findItemsByOrderId(orderId);
    return items.some((item) => item.fulfilledQuantity < item.quantity)
      ? OrderStatusValues.PARTIALLY_FULFILLED
      : OrderStatusValues.FULFILLED;
  }

  // What reaching a status writes besides the status itself: the moment it happened, and on a cancelled order who
  // cancelled it and the end of its hold. Only staff move an order here, so a cancellation is theirs
  private statusPatch(order: Order, status: OrderStatus): Partial<NewOrder> {
    const now = new Date();
    const patch: Partial<NewOrder> = { status };
    if (isHandedOver(status)) {
      patch.fulfilledAt = now;
      // An order nobody ships reaches its customer as it is handed over
      if (!order.shipmentStatus) Object.assign(patch, this.deliveredPatch(order));
    } else if (CANCELLED_STATUSES.includes(status)) {
      patch.cancelledAt = now;
      patch.cancelledByCustomer = false;
      patch.onHold = false;
    }
    return patch;
  }

  // What the customer having the goods writes: the moment, and the money collected at the door
  private deliveredPatch(order: Order): Partial<NewOrder> {
    const patch: Partial<NewOrder> = { deliveredAt: new Date() };
    if (order.paymentStatus === OrderPaymentStatusValues.COD) {
      patch.paymentStatus = OrderPaymentStatusValues.COD_PAID;
    } else if (order.paymentStatus === OrderPaymentStatusValues.PARTIALLY_PAID) {
      patch.paymentStatus = OrderPaymentStatusValues.PAID;
    }
    return patch;
  }

  // Returns order detail with items
  async findById(id: string): Promise<OrderDetailDto> {
    const entity = await this.repository.findById(id);
    if (!entity) throw new NotFoundException('Order not found.');

    const itemRows = await this.repository.findItemsByOrderId(id);
    return OrderDetailDto.fromDetail(entity, itemRows.map(OrderItemDto.from));
  }

  // Returns paginated orders for the data table
  async findForTable(state: TableState): Promise<{ result: OrderDto[]; count: number }> {
    const filterWhere = FilterProcessor.buildWhere(state.filters, OrdersDomainService.FIELD_MAP);
    const searchWhere = FilterProcessor.buildSearch(state.search, OrdersDomainService.FIELD_MAP);
    const where = and(filterWhere, searchWhere);
    const orderBy = FilterProcessor.buildOrderBy(state.sort, OrdersDomainService.FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;

    const { result: rows, count } = await this.repository.findAllAndCount({
      where: where || undefined,
      orderBy: orderBy.length > 0 ? orderBy : [desc(orders.createdAt)],
      limit,
      offset,
    });

    return { result: rows.map(OrderDto.from), count };
  }

  // Returns one page of the order's picks that still have units to pack, in the order a packer walks the store unless
  // sorted otherwise
  async findNotPackedForTable(
    orderId: string,
    state: TableState,
  ): Promise<{ result: OrderNotPackedRowDto[]; count: number }> {
    const orderBy = FilterProcessor.buildOrderBy(state.sort, OrdersDomainService.NOT_PACKED_SORT_FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;
    const { result, count } = await this.repository.findNotPacked(orderId, {
      where: FilterProcessor.buildSearch(state.search, OrdersDomainService.NOT_PACKED_SEARCH_FIELD_MAP),
      orderBy: [...orderBy, ...notPackedWalkingOrder],
      limit,
      offset,
    });
    return { result: result.map((row) => OrderNotPackedRowDto.from(row)), count };
  }

  // Counts an order's items, for its Items tab
  async findCounts(id: string): Promise<OrderCountsDto> {
    return OrderCountsDto.from(await this.repository.findCountsOrThrow(id));
  }

  // Builds denormalized order item rows using the variant's own price
  private async buildOrderItems(items: CreateOrderItemDto[]): Promise<{
    itemRows: {
      offeringId: string;
      offeringVariantId: string;
      name: string;
      quantity: number;
      unitPrice: bigint;
      taxRate: Decimal;
      taxAmount: Decimal;
      subtotal: Decimal;
      total: Decimal;
      notes: string | null;
    }[];
    subtotal: Decimal;
    taxAmount: Decimal;
  }> {
    const itemRows: {
      offeringId: string;
      offeringVariantId: string;
      name: string;
      quantity: number;
      unitPrice: bigint;
      taxRate: Decimal;
      taxAmount: Decimal;
      subtotal: Decimal;
      total: Decimal;
      notes: string | null;
    }[] = [];
    let orderSubtotal = new Decimal(0);
    let orderTaxAmount = new Decimal(0);

    for (const item of items) {
      const variant = await this.repository.findVariantWithOffering(item.offeringVariantId);
      if (!variant) {
        throw new NotFoundException(`Variant ${item.offeringVariantId} not found.`);
      }

      // Orders carry no tax until the tax engine determines it from the item's tax class (tax-design.md §5)
      const taxRate = new Decimal(0);
      // TODO(pricing): offering_variants.price was removed with the catalog teardown — a variant's
      const unitPrice = new Decimal(0);

      const lineSubtotal = unitPrice.times(item.quantity);
      const lineTax = lineSubtotal.times(taxRate).dividedBy(100);
      const lineTotal = lineSubtotal.plus(lineTax);

      itemRows.push({
        offeringId: variant.offeringId,
        offeringVariantId: item.offeringVariantId,
        name: variantLabel(variant.offeringName, variant.dimensions),
        quantity: item.quantity,
        unitPrice: 0n,
        taxRate,
        taxAmount: lineTax,
        subtotal: lineSubtotal,
        total: lineTotal,
        notes: item.notes ?? null,
      });

      orderSubtotal = orderSubtotal.plus(lineSubtotal);
      orderTaxAmount = orderTaxAmount.plus(lineTax);
    }

    return { itemRows, subtotal: orderSubtotal, taxAmount: orderTaxAmount };
  }
}

function toMinorBigInt(value: Decimal): bigint {
  return BigInt(value.toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0));
}

// A delivery order starts with its shipment not yet handed to a courier; any other order has no shipment
function initialShipmentStatus(type: OrderType): OrderShipmentStatus | null {
  return type === OrderTypeValues.DELIVERY ? OrderShipmentStatusValues.NOT_SHIPPED : null;
}

function onHold(): ConflictException {
  return new ConflictException({
    label: 'Order On Hold',
    detail: 'This order is on hold. Lift the hold before changing it.',
  });
}

function isHandedOver(status: OrderStatus): boolean {
  return status === OrderStatusValues.FULFILLED || status === OrderStatusValues.PARTIALLY_FULFILLED;
}
