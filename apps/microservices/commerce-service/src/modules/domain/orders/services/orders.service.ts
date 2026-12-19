import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import Decimal from '@vritti/api-sdk/decimal';
import { and, desc } from '@vritti/api-sdk/drizzle-orm';
import {
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
  NotFoundException,
} from '@vritti/api-sdk/exceptions';
import { type CurrencyAmountDto, type CurrencyCode, majorToMinor } from '@vritti/api-sdk/money';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  type B2bOrderTerms,
  InventoryTrackingValues,
  inventoryItemLots,
  inventoryItemSerials,
  inventoryItems,
  locations,
  type NewB2bOrderTerms,
  type NewOrder,
  type Order,
  type OrderItem,
  type OrderPaymentStatus,
  OrderPaymentStatusValues,
  type OrderShipmentStatus,
  OrderShipmentStatusValues,
  OrderSourceValues,
  type OrderStatus,
  OrderStatusValues,
  type OrderType,
  OrderTypeValues,
  orderItems,
  orders,
} from '@/db/schema';
import { OrderB2bDto, OrderDetailDto, OrderDto, OrderItemDto, OrderTableRowDto } from '../dto/entity/order.dto';
import { OrderCountsDto } from '../dto/entity/order-counts.dto';
import { OrderNotPackedRowDto } from '../dto/entity/order-not-packed-row.dto';
import type { AddOrderItemLineDto, AddOrderItemsDto } from '../dto/request/add-order-items.dto';
import type { CreateOrderInput } from '../dto/request/create-order.dto';
import type { CheckoutOrderInput, PaidOrderInput } from '../dto/request/paid-order-input.dto';
import type { PurchaseOrderOrderInput } from '../dto/request/purchase-order-order-input.dto';
import type { RemoveOrderItemDto } from '../dto/request/remove-order-item.dto';
import type { UpdateOrderChargesDto } from '../dto/request/update-order-charges.dto';
import type { UpdateOrderItemDto } from '../dto/request/update-order-item.dto';
import { type OrderEditLock, OrderEditLockValues, orderChargesLock, orderItemsLock } from '../order-editing';
import { isOpenToStaff, OrderActionValues, type OrderUndoAction, orderActions } from '../order-flow';
import { lineAmounts, orderTotals } from '../order-totals';
import {
  BEFORE_FULFILLMENT_STATUSES,
  CANCELLED_STATUSES,
  COURIER_DRIVEN_STATUSES,
  COURIER_REPORTED_STATUSES,
  COURIER_STATUS_MOVES,
  HOLDABLE_STATUSES,
  ORDER_STATUS_TRANSITIONS,
  ORDER_UNDO_STEPS,
  SHIPMENT_ORDER_EFFECT,
  SHIPMENT_REQUIRES_ORDER,
  SHIPMENT_STATUS_TRANSITIONS,
  SHIPMENT_UNDO_STEPS,
} from '../order-transitions';
import {
  notPackedLeftQuantity,
  notPackedWalkingOrder,
  OrdersDomainRepository,
  type OrderWithState,
  type ShippedStockRow,
  type SiteInventoryItem,
} from '../repositories/orders.repository';

@Injectable()
export class OrdersDomainService {
  private readonly logger = new Logger(OrdersDomainService.name);

  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    orderNumber: { column: orders.orderNumber, type: 'string' },
    customerName: { column: orders.customerName, type: 'string' },
  };
  private static readonly FILTER_FIELD_MAP: FieldMap = {
    ...OrdersDomainService.SEARCH_FIELD_MAP,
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

  // Opens an order staff take for a saved customer — by phone or message — with no items yet, nothing paid and nothing
  // set aside, keeping the customer's name, phone and delivery address as they are now. Priced in the store's currency,
  // which the caller reads from the request's site context
  async create(
    data: CreateOrderInput,
    currencyCode: string,
  ): Promise<CreateResponseDto<{ id: string; orderNumber: string }>> {
    const shipment = { shipmentAddress: data.type === OrderTypeValues.DELIVERY ? data.shipmentAddress : null };

    const orderNumber = await this.repository.generateOrderNumber();
    const entity = await this.repository.create({
      orderNumber,
      type: data.type,
      channel: OrderSourceValues.STAFF,
      status: OrderStatusValues.UNFULFILLED,
      shipmentStatus: initialShipmentStatus(data.type),
      paymentStatus: OrderPaymentStatusValues.UNPAID,
      partyId: data.partyId,
      customerName: data.customerName,
      customerPhone: data.customerPhone,
      ...shipment,
      notes: data.notes ?? null,
      currencyCode,
      subtotal: 0n,
      taxAmount: 0n,
      serviceCharge: 0n,
      deliveryCharge: 0n,
      discountAmount: 0n,
      totalAmount: 0n,
    });

    this.logger.log(`Created staff order: ${entity.orderNumber} (${entity.id})`);
    return {
      success: true,
      message: `Order ${entity.orderNumber} created.`,
      data: { id: entity.id, orderNumber: entity.orderNumber },
    };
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

  // Places the B2B order a site of ours keeps for another site's PO it supplies, at the site the transaction is in: the
  // buying legal entity's party, shipped to the receiving site, one line per PO line in the item's stock unit made of the
  // item itself, before tax — tax comes on its billing. Waits to be packed like any placed order; refused when the site
  // does not carry an item
  async createForPurchaseOrder(input: PurchaseOrderOrderInput, siteId: string): Promise<Order> {
    const carried = await this.repository.findSiteInventoryItems(
      input.lines.map((line) => line.inventoryItemId),
      siteId,
    );
    const itemsById = new Map(carried.map((item) => [item.id, item]));
    const missing = input.lines.filter((line) => !itemsById.has(line.inventoryItemId));
    if (missing.length > 0) {
      throw new ConflictException({
        label: 'Not Carried',
        detail: `The supplying site no longer carries ${pluralize('item', missing.length, true)} of ${input.poNumber}.`,
      });
    }
    const serial = carried.filter(
      (item) =>
        item.tracking === InventoryTrackingValues.SERIAL || item.tracking === InventoryTrackingValues.LOT_SERIAL,
    );
    if (serial.length > 0) {
      throw new ConflictException({
        label: 'Serial-Tracked Items',
        detail: `${serial.map((item) => item.name).join(', ')} ${serial.length === 1 ? 'is' : 'are'} tracked by serial number, which moving stock between our sites doesn't handle yet.`,
      });
    }
    const lines = input.lines.flatMap((line) => {
      const item = itemsById.get(line.inventoryItemId);
      return item ? [{ line, item, amounts: lineAmounts(line.unitPrice, line.quantity, 0) }] : [];
    });
    const totals = orderTotals(
      lines.map(({ amounts }) => amounts),
      { serviceCharge: 0n, deliveryCharge: 0n, discountAmount: 0n },
    );
    const orderNumber = await this.repository.generateOrderNumber();
    const order = await this.repository.create({
      orderNumber,
      type: OrderTypeValues.B2B,
      channel: OrderSourceValues.PURCHASE_ORDER,
      status: OrderStatusValues.UNFULFILLED,
      shipmentStatus: initialShipmentStatus(OrderTypeValues.B2B),
      paymentStatus: null,
      partyId: input.partyId,
      customerName: input.receivingSiteName,
      customerPhone: null,
      shipmentAddress: input.receivingAddress,
      purchaseOrderId: input.purchaseOrderId,
      notes: null,
      currencyCode: input.currencyCode,
      ...totals,
      serviceCharge: 0n,
      deliveryCharge: 0n,
      discountAmount: 0n,
    });
    const created = await this.repository.createItems(
      lines.map(({ line, item, amounts }) => ({
        orderId: order.id,
        purchaseOrderItemId: line.purchaseOrderItemId,
        name: item.name,
        code: item.sku,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        taxRate: 0,
        ...amounts,
      })),
    );
    const itemByPoItem = new Map(lines.map(({ line, item }) => [line.purchaseOrderItemId, item]));
    await this.repository.createComponents(
      created.flatMap((row) => {
        const item = row.purchaseOrderItemId ? itemByPoItem.get(row.purchaseOrderItemId) : undefined;
        return item
          ? [
              {
                orderItemId: row.id,
                inventoryItemId: item.id,
                uomId: item.uomId,
                quantity: 1,
                inventoryItemName: item.name,
                inventoryItemSku: item.sku,
              },
            ]
          : [];
      }),
    );
    this.logger.log(`Placed B2B order ${order.orderNumber} for ${input.poNumber}`);
    return order;
  }

  // Adds inventory items the site carries to an order staff placed, each at the price staff set — all of them or none.
  // Each line is made of its item itself, one stock unit per unit ordered, so allocation, picking and packing read it
  // like any other line
  async addItems(dto: AddOrderItemsDto): Promise<CreateResponseDto<{ id: string }[]>> {
    const order = await this.requireItemsEditable(dto.id);
    const inventoryItemIds = dto.items.map((line) => line.inventoryItemId);
    const carried = await this.repository.findSiteInventoryItems(inventoryItemIds, order.siteId);
    const onOrder = new Set(await this.repository.findInventoryItemIdsOnOrder(order.id, inventoryItemIds));
    const itemsById = new Map(carried.map((item) => [item.id, item]));

    // Every line is checked before anything is written, each refusal named by its place in the items sent
    const seen = new Set<string>();
    const refused: RefusedLine[] = [];
    const accepted: { item: SiteInventoryItem; line: AddOrderItemLineDto; index: number }[] = [];
    dto.items.forEach((line, index) => {
      const field = `items.${index}.inventoryItemId`;
      const item = itemsById.get(line.inventoryItemId);
      const repeated = seen.has(line.inventoryItemId);
      seen.add(line.inventoryItemId);
      if (!item) {
        refused.push({ field, message: 'Not carried at this site', onOrder: false });
      } else if (repeated) {
        refused.push({ field, message: 'Picked more than once', onOrder: false });
      } else if (onOrder.has(item.id)) {
        refused.push({ field, message: 'Already on the order', onOrder: true });
      } else {
        accepted.push({ item, line, index });
      }
    });
    if (refused.length > 0) throw itemsRefused(refused, order);

    const lines = accepted.map(({ item, line, index }) => ({
      item,
      quantity: line.quantity,
      unitPrice: orderMinor(line.unitPrice, order.currencyCode, `items.${index}.unitPrice`),
      taxRate: line.taxRate,
    }));

    return this.repository.transaction(async () => {
      const created = await this.repository.createItems(
        lines.map(({ item, quantity, unitPrice, taxRate }) => ({
          orderId: order.id,
          name: item.name,
          code: item.sku,
          quantity,
          unitPrice,
          taxRate,
          ...lineAmounts(unitPrice, quantity, taxRate),
        })),
      );
      // A line keeps its item's SKU as its code, unique in the organization, so each new line finds its item by it
      const lineIdBySku = new Map(created.map((row) => [row.code, row.id]));
      const lineIds = lines.flatMap(({ item }) => {
        const lineId = lineIdBySku.get(item.sku);
        return lineId ? [{ lineId, item }] : [];
      });
      await this.repository.createComponents(
        lineIds.map(({ lineId, item }) => ({
          orderItemId: lineId,
          inventoryItemId: item.id,
          uomId: item.uomId,
          quantity: 1,
          inventoryItemName: item.name,
          inventoryItemSku: item.sku,
        })),
      );
      await this.applyTotals(order);
      this.logger.log(`Order ${order.orderNumber}: added ${pluralize('item', lines.length, true)}`);
      return {
        success: true,
        message: `${pluralize('item', lines.length, true)} added to ${order.orderNumber}.`,
        data: lineIds.map(({ lineId }) => ({ id: lineId })),
      };
    });
  }

  // Moves the order to a status staff may set by hand. A paused order only takes a cancellation, and on a shipped
  // order the hand-over and the delivery are the courier's to report through the shipment status
  async updateStatus(id: string, status: OrderStatus): Promise<OrderDto> {
    const existing = await this.requireOrder(id);
    if (existing.onHold && !CANCELLED_STATUSES.includes(status)) throw onHold();
    if (ORDER_UNDO_STEPS[existing.status]?.to === status) throw undoOnly();

    if (!ORDER_STATUS_TRANSITIONS[existing.status].includes(status)) {
      throw new BadRequestException({
        label: 'Status Change Not Allowed',
        detail: `An order that is ${existing.status} cannot be moved to ${status}.`,
      });
    }
    if (status === OrderStatusValues.PACKING_IN_PROGRESS) {
      const items = await this.repository.findItemsByOrderId(existing.id);
      if (items.length === 0) {
        throw new BadRequestException({
          label: 'No Items To Pack',
          detail: `Add an item to ${existing.orderNumber} before packing it.`,
        });
      }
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
    if (SHIPMENT_UNDO_STEPS[existing.shipmentStatus] === shipmentStatus) throw undoOnly();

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

  // Changes the quantity, price and tax rate of one line of an order staff placed, and the order's totals with it
  async updateItem(dto: UpdateOrderItemDto): Promise<SuccessResponseDto> {
    const order = await this.requireItemsEditable(dto.id);
    const line = await this.requireItem(order.id, dto.itemId);
    const unitPrice = orderMinor(dto.unitPrice, order.currencyCode, 'unitPrice');
    const taxRate = dto.taxRate ?? 0;

    await this.repository.transaction(async () => {
      await this.repository.updateItem(line.id, {
        quantity: dto.quantity,
        unitPrice,
        taxRate,
        ...lineAmounts(unitPrice, dto.quantity, taxRate),
      });
      await this.applyTotals(order);
    });
    this.logger.log(`Order ${order.orderNumber}: line ${line.name} set to ${dto.quantity}`);
    return { success: true, message: `"${line.name}" updated on ${order.orderNumber}.` };
  }

  // Sets the delivery charge and the discount of an order staff placed while it still waits, and its total with them
  async updateCharges(dto: UpdateOrderChargesDto): Promise<SuccessResponseDto> {
    const order = await this.requireOrderWithState(dto.id);
    throwIfLocked(orderChargesLock(order), order);
    const deliveryCharge = orderMinor(dto.deliveryCharge, order.currencyCode, 'deliveryCharge');
    const discountAmount = orderMinor(dto.discountAmount, order.currencyCode, 'discountAmount');

    await this.repository.transaction(() => this.applyTotals({ ...order, deliveryCharge, discountAmount }));
    this.logger.log(`Order ${order.orderNumber}: delivery charge ${deliveryCharge}, discount ${discountAmount}`);
    return { success: true, message: `Charges of ${order.orderNumber} updated.` };
  }

  // Moves the shipment forward to what the courier reports, skipped steps included, and never back: a late or replayed
  // update behind it is ignored, a failed delivery may go out again, and delivered, returned or lost are final. The
  // first report that the courier has the parcel fulfils an order still waiting in the store, and a delivery delivers
  // it. Null when there is nothing to do: the status is not one a courier reports, the order waits for no courier,
  // it already stands there, or the update is behind it
  async applyCourierStatus(id: string, shipmentStatus: OrderShipmentStatus): Promise<OrderDto | null> {
    const existing = await this.requireOrder(id);
    if (!COURIER_REPORTED_STATUSES.includes(shipmentStatus)) return null;
    const moves = existing.shipmentStatus ? (COURIER_STATUS_MOVES[existing.shipmentStatus] ?? []) : [];
    if (!moves.includes(shipmentStatus)) {
      if (existing.shipmentStatus !== shipmentStatus) {
        this.logger.log(
          `Order ${existing.orderNumber} ignored courier update ${shipmentStatus}; its shipment stays ${existing.shipmentStatus}`,
        );
      }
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

  // Records what a B2B order was placed on, in the caller's transaction
  async recordB2bTerms(data: NewB2bOrderTerms): Promise<void> {
    await this.repository.createB2bTerms(data);
  }

  // Closes the delivery a B2B order just handed over, in the caller's transaction: what it took moves onto each line's
  // shipped quantity, its stock and packages onto the delivery, and an order with something left to ship opens again
  // for its next delivery — waiting to be packed, with nothing on its way. Returns whether it opened again
  async closeB2bDelivery(order: Order, orderDeliveryId: string): Promise<boolean> {
    await this.repository.tagIssuedAllocations(order.id, orderDeliveryId);
    await this.repository.shipFulfilledItems(order.id);
    await this.repository.update(order.id, { transportDocumentNumber: null, transportDocumentDate: null });
    const items = await this.repository.findItemsByOrderId(order.id);
    const rest = items.some((item) => new Decimal(item.quantity).gt(item.shippedQuantity));
    if (!rest) return false;
    await this.repository.update(order.id, {
      status: OrderStatusValues.UNFULFILLED,
      shipmentStatus: OrderShipmentStatusValues.NOT_SHIPPED,
      fulfilledAt: null,
    });
    this.logger.log(`B2B order ${order.orderNumber} opened again for what is left to ship`);
    return true;
  }

  // Records the transport document a B2B order's next delivery travels with, in place of any recorded before
  async setTransportDocument(order: Order, document: { number: string; date: string }): Promise<SuccessResponseDto> {
    if (order.type !== OrderTypeValues.B2B) {
      throw new BadRequestException({
        label: 'Not a Transfer',
        detail: `${order.orderNumber} goes to a customer; its courier carries its paperwork.`,
      });
    }
    await this.repository.update(order.id, {
      transportDocumentNumber: document.number,
      transportDocumentDate: document.date,
    });
    this.logger.log(`B2B order ${order.orderNumber} travels with transport document ${document.number}`);
    return { success: true, message: `Transport document ${document.number} recorded on ${order.orderNumber}.` };
  }

  // Takes a B2B delivery back after it left, in the caller's transaction: each line ships that much less and the order,
  // done or waiting, waits to ship it again; one being packed keeps its packing. Returns whether it waits now
  async reopenTakenBack(order: Order, takenBack: Map<string, number>): Promise<boolean> {
    for (const item of await this.repository.findItemsByOrderId(order.id)) {
      const quantity = takenBack.get(item.id);
      if (quantity === undefined) continue;
      await this.repository.updateItem(item.id, {
        shippedQuantity: new Decimal(item.shippedQuantity).minus(quantity).toNumber(),
      });
    }
    if (order.status !== OrderStatusValues.FULFILLED && order.status !== OrderStatusValues.UNFULFILLED) return false;
    await this.repository.update(order.id, {
      status: OrderStatusValues.UNFULFILLED,
      shipmentStatus: OrderShipmentStatusValues.NOT_SHIPPED,
      fulfilledAt: null,
    });
    this.logger.log(`B2B order ${order.orderNumber} waits to ship what its taken-back delivery carried`);
    return true;
  }

  // Brings a B2B order's lines to what its PO still orders of each, in the caller's transaction, while it waits for its
  // next delivery — never while it is being packed, and never below what earlier deliveries shipped. The caller has
  // freed what the order held. An order with nothing left to ship is done: fulfilled once something shipped, cancelled
  // otherwise. Returns whether it still has something to ship
  async followPurchaseOrder(order: Order, dues: Map<string, number>): Promise<boolean> {
    if (order.status !== OrderStatusValues.UNFULFILLED) {
      throw new ConflictException({
        label: 'Order Being Packed',
        detail: `${order.orderNumber} is being packed at the supplying site; change the purchase order once it has left.`,
      });
    }
    const items = await this.repository.findItemsByOrderId(order.id);
    const dueOf = (item: OrderItem): number => {
      const due = item.purchaseOrderItemId === null ? undefined : dues.get(item.purchaseOrderItemId);
      if (due === undefined) throw new InternalServerErrorException(`${order.orderNumber} has a line its PO doesn't.`);
      return due;
    };
    const below = items.filter((item) => new Decimal(dueOf(item)).lt(item.shippedQuantity));
    if (below.length > 0) {
      throw new ConflictException({
        label: 'Already Shipped',
        detail: `${order.orderNumber} already shipped more of ${below.map((item) => item.name).join(', ')} than the purchase order would still order.`,
      });
    }
    for (const item of items) {
      const quantity = dueOf(item);
      if (new Decimal(quantity).eq(item.quantity)) continue;
      await this.repository.updateItem(item.id, { quantity, ...lineAmounts(item.unitPrice, quantity, item.taxRate) });
    }
    await this.applyTotals(order);
    const refreshed = await this.repository.findItemsByOrderId(order.id);
    if (refreshed.some((item) => new Decimal(item.quantity).gt(item.shippedQuantity))) return true;
    const shipped = refreshed.some((item) => new Decimal(item.shippedQuantity).gt(0));
    await this.repository.update(order.id, {
      status: shipped ? OrderStatusValues.FULFILLED : OrderStatusValues.CANCELLED_BEFORE_FULFILLMENT,
      shipmentStatus: shipped ? OrderShipmentStatusValues.IN_TRANSIT : OrderShipmentStatusValues.CANCELLED,
      ...(shipped ? {} : { cancelledAt: new Date() }),
    });
    this.logger.log(`B2B order ${order.orderNumber} ${shipped ? 'fulfilled' : 'cancelled'} with its purchase order`);
    return false;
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

  // Takes the order back its last step with its shipment, refused when it moved since requireUndoable checked it
  async undoStep(order: Order, action: OrderUndoAction): Promise<SuccessResponseDto> {
    const step = ORDER_UNDO_STEPS[order.status];
    if (!step) throw new ConflictException(UNDO_REFUSED[action]);
    const patch: Partial<NewOrder> = { status: step.to };
    const shipmentStatus = order.shipmentStatus ? SHIPMENT_UNDO_STEPS[order.shipmentStatus] : undefined;
    if (shipmentStatus) patch.shipmentStatus = shipmentStatus;

    if (!(await this.repository.updateInState(order.id, order, patch))) {
      throw new ConflictException(UNDO_REFUSED[action]);
    }
    this.logger.log(
      `Order ${order.orderNumber} undone ${order.status} -> ${step.to}, shipment ${order.shipmentStatus} -> ${shipmentStatus ?? order.shipmentStatus}`,
    );
    return {
      success: true,
      message:
        action === OrderActionValues.UNDO_PICK_LIST
          ? `${order.orderNumber} is back to Unfulfilled.`
          : `Packing of ${order.orderNumber} reopened.`,
    };
  }

  // Sets where the order's money stands, as staff say: unpaid, partly or fully paid, or cash on delivery and its
  // collection. An order whose gateway payment is being refunded keeps the status its refund gives it
  async setPaymentStatus(id: string, paymentStatus: OrderPaymentStatus): Promise<SuccessResponseDto> {
    const existing = await this.requireOrder(id);
    if (existing.paymentStatus === null) {
      throw new ConflictException({
        label: 'Settled on Billing',
        detail: `${existing.orderNumber} is an order from one of our sites; what it owes is settled on its billing.`,
      });
    }
    if (REFUND_PAYMENT_STATUSES.includes(existing.paymentStatus)) {
      throw new ConflictException({
        label: 'Refund Under Way',
        detail: `The payment of ${existing.orderNumber} is being refunded through the gateway, so its status follows the refund.`,
      });
    }
    await this.repository.update(existing.id, { paymentStatus });
    this.logger.log(`Order ${existing.orderNumber} payment ${existing.paymentStatus} -> ${paymentStatus}`);
    return {
      success: true,
      message: `${existing.orderNumber} marked ${PAYMENT_STATUS_WORDS[paymentStatus]}.`,
    };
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

  // What the customer having the goods writes: the moment, and the money collected at the door. An order staff placed
  // keeps the payment status staff set on it
  private deliveredPatch(order: Order): Partial<NewOrder> {
    const patch: Partial<NewOrder> = { deliveredAt: new Date() };
    if (order.channel === OrderSourceValues.STAFF) return patch;
    if (order.paymentStatus === OrderPaymentStatusValues.COD) {
      patch.paymentStatus = OrderPaymentStatusValues.COD_PAID;
    } else if (order.paymentStatus === OrderPaymentStatusValues.PARTIALLY_PAID) {
      patch.paymentStatus = OrderPaymentStatusValues.PAID;
    }
    return patch;
  }

  // Returns order detail with items, what was paid towards it by hand, whether staff may still change it and, for a B2B
  // order, the PO it supplies
  async findById(id: string): Promise<OrderDetailDto> {
    const entity = await this.requireOrderWithState(id);
    const itemRows = await this.repository.findItemsByOrderId(id);
    const terms = entity.type === OrderTypeValues.B2B ? await this.findB2bTermsOrThrow(id) : null;
    return OrderDetailDto.fromDetail(
      entity,
      itemRows.map(OrderItemDto.from),
      { itemsLock: orderItemsLock(entity), chargesLock: orderChargesLock(entity) },
      terms ? OrderB2bDto.from(terms) : null,
    );
  }

  // Returns paginated orders for the data table
  async findForTable(state: TableState): Promise<{ result: OrderTableRowDto[]; count: number }> {
    const filterWhere = FilterProcessor.buildWhere(state.filters, OrdersDomainService.FILTER_FIELD_MAP);
    const searchWhere = FilterProcessor.buildSearch(state.search, OrdersDomainService.SEARCH_FIELD_MAP);
    const where = and(filterWhere, searchWhere);
    const orderBy = FilterProcessor.buildOrderBy(state.sort, OrdersDomainService.FILTER_FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;

    const { result: rows, count } = await this.repository.findTablePage({
      where: where || undefined,
      orderBy: orderBy.length > 0 ? orderBy : [desc(orders.createdAt)],
      limit,
      offset,
    });

    return { result: rows.map(OrderTableRowDto.fromRow), count };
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

  // What a B2B order was placed on, which its deliveries move stock and bill by
  async findB2bTermsOrThrow(orderId: string): Promise<B2bOrderTerms> {
    const terms = await this.repository.findB2bTerms(orderId);
    if (!terms) throw new NotFoundException('B2B order terms not found.');
    return terms;
  }

  // An order's lines as stored, in their order
  findItemRows(orderId: string): Promise<OrderItem[]> {
    return this.repository.findItemsByOrderId(orderId);
  }

  // What the order's current delivery carries, quant by quant, with the cost each left at
  findRoundStock(orderId: string): Promise<{ quantity: number; unitCost: bigint }[]> {
    return this.repository.findRoundStock(orderId);
  }

  // The stock a B2B delivery took, quant by quant, with its lot, supplier and cost
  findShippedStock(orderDeliveryId: string): Promise<ShippedStockRow[]> {
    return this.repository.findShippedStock(orderDeliveryId);
  }

  // The B2B order a site of ours keeps for a PO, if it placed one
  findB2bByPurchaseOrder(purchaseOrderId: string): Promise<Order | undefined> {
    return this.repository.findByPurchaseOrderId(purchaseOrderId);
  }

  // Loads an order's row, throwing when it is out of reach
  findRowOrThrow(id: string): Promise<Order> {
    return this.requireOrder(id);
  }

  // Returns the order when it can take the undo named now, refusing a paused order or one standing anywhere else
  async requireUndoable(id: string, action: OrderUndoAction): Promise<Order> {
    const existing = await this.requireOrder(id);
    if (existing.onHold) throw onHold();
    if (!orderActions(existing).includes(action)) throw new ConflictException(UNDO_REFUSED[action]);
    return existing;
  }

  // Removes one line of an order staff placed, with what it is made of, and recomputes the order's totals
  async removeItem(dto: RemoveOrderItemDto): Promise<SuccessResponseDto> {
    const order = await this.requireItemsEditable(dto.id);
    const line = await this.requireItem(order.id, dto.itemId);

    await this.repository.transaction(async () => {
      await this.repository.deleteItem(line.id);
      await this.applyTotals(order);
    });
    this.logger.log(`Order ${order.orderNumber}: removed line ${line.name}`);
    return { success: true, message: `"${line.name}" removed from ${order.orderNumber}.` };
  }

  private async requireOrderWithState(id: string): Promise<OrderWithState> {
    const existing = await this.repository.findWithState(id);
    if (!existing) throw new NotFoundException('Order not found.');
    return existing;
  }

  // Loads an order whose items staff may still change, refusing one they may not
  private async requireItemsEditable(id: string): Promise<OrderWithState> {
    const order = await this.requireOrderWithState(id);
    throwIfLocked(orderItemsLock(order), order);
    return order;
  }

  private async requireItem(orderId: string, itemId: string) {
    const line = await this.repository.findItem(orderId, itemId);
    if (!line) throw new NotFoundException('Order item not found.');
    return line;
  }

  // Totals the order again from its lines as they now stand and the charges given, refusing a discount larger than
  // the order would come to
  private async applyTotals(order: Pick<Order, 'id' | 'serviceCharge' | 'deliveryCharge' | 'discountAmount'>) {
    const lines = await this.repository.findItemsByOrderId(order.id);
    const totals = orderTotals(lines, order);
    if (totals.totalAmount < 0n) {
      throw new BadRequestException({
        label: 'Discount Too Large',
        detail: 'The discount is more than the order would come to. Lower the discount first.',
        errors: [{ field: 'discountAmount', message: 'More than the order total' }],
      });
    }
    await this.repository.update(order.id, {
      ...totals,
      deliveryCharge: order.deliveryCharge,
      discountAmount: order.discountAmount,
    });
  }
}

// The payment statuses a gateway refund sets; staff do not change them by hand
const REFUND_PAYMENT_STATUSES: readonly OrderPaymentStatus[] = [
  OrderPaymentStatusValues.REFUND_INITIATED,
  OrderPaymentStatusValues.PARTIALLY_REFUNDED,
  OrderPaymentStatusValues.REFUNDED,
  OrderPaymentStatusValues.REFUND_FAILED,
];

const PAYMENT_STATUS_WORDS: Record<OrderPaymentStatus, string> = {
  UNPAID: 'unpaid',
  PAID: 'paid',
  PARTIALLY_PAID: 'partially paid',
  COD: 'cash on delivery',
  COD_PAID: 'cash on delivery collected',
  REFUND_INITIATED: 'refund initiated',
  PARTIALLY_REFUNDED: 'partially refunded',
  REFUNDED: 'refunded',
  REFUND_FAILED: 'refund failed',
};

const EDIT_LOCK_DETAIL: Record<OrderEditLock, string> = {
  [OrderEditLockValues.NOT_STAFF_ORDER]:
    'Only an order taken by staff in VAP can be changed; this one came from its checkout.',
  [OrderEditLockValues.NOT_UNFULFILLED]: 'Only an order that is still unfulfilled can be changed.',
  [OrderEditLockValues.ON_HOLD]: 'This order is on hold. Lift the hold before changing it.',
  [OrderEditLockValues.STOCK_SET_ASIDE]: 'Stock is already set aside or packed for this order, so its items are fixed.',
};

const UNDO_REFUSED: Record<OrderUndoAction, { label: string; detail: string }> = {
  [OrderActionValues.UNDO_PICK_LIST]: {
    label: 'Cannot Go Back',
    detail: 'Only an order still being packed goes back to unfulfilled, so reopen its packing first if it is packed.',
  },
  [OrderActionValues.UNDO_PACKING]: {
    label: 'Cannot Reopen Packing',
    detail: 'Only a packed order with no courier booked can be reopened, so cancel its pickup first if one is booked.',
  },
};

interface RefusedLine {
  field: string;
  message: string;
  onOrder: boolean;
}

// Refuses items that cannot be added, each named by its place in the items sent: a conflict when every one is on the
// order already, else a bad request
function itemsRefused(
  refused: RefusedLine[],
  order: Pick<Order, 'orderNumber'>,
): BadRequestException | ConflictException {
  const errors = refused.map(({ field, message }) => ({ field, message }));
  if (refused.every((line) => line.onOrder)) {
    return new ConflictException({
      label: 'Already On The Order',
      detail: `Already on ${order.orderNumber}: ${pluralize('picked item', refused.length, true)}. Change the quantity of their lines instead; nothing was added.`,
      errors,
    });
  }
  return new BadRequestException({
    label: 'Items Cannot Be Added',
    detail: 'Only items this site carries can be added, each once and not already on the order. Nothing was added.',
    errors,
  });
}

// Refuses a change to an order staff may not change now, saying why
function throwIfLocked(lock: OrderEditLock | null, order: Pick<Order, 'orderNumber'>): void {
  if (!lock) return;
  throw new ConflictException({ label: `${order.orderNumber} Cannot Change`, detail: EDIT_LOCK_DETAIL[lock] });
}

// An amount staff typed for the order, in minor units, refused when it is not in the order's currency
function orderMinor(amount: CurrencyAmountDto, currencyCode: string, field: string): bigint {
  if (amount.currency !== currencyCode) {
    throw new BadRequestException({
      label: 'Wrong Currency',
      detail: `This order is priced in ${currencyCode}.`,
      errors: [{ field, message: `Use ${currencyCode}` }],
    });
  }
  return majorToMinor(amount.value, currencyCode as CurrencyCode, field);
}

// The address a delivery order goes to, with the city, state and postalCode a courier needs
// A delivery order starts with its shipment not yet handed to a courier; any other order has no shipment
function initialShipmentStatus(type: OrderType): OrderShipmentStatus | null {
  return type === OrderTypeValues.DELIVERY || type === OrderTypeValues.B2B
    ? OrderShipmentStatusValues.NOT_SHIPPED
    : null;
}

function onHold(): ConflictException {
  return new ConflictException({
    label: 'Order On Hold',
    detail: 'This order is on hold. Lift the hold before changing it.',
  });
}

// Refuses a step back asked as a plain status change, since only its undo gives back what the step did to stock
function undoOnly(): BadRequestException {
  return new BadRequestException({
    label: 'Status Change Not Allowed',
    detail: 'Use Back to Unfulfilled or Reopen Packing to take the order back, so its stock and packages follow.',
  });
}

function isHandedOver(status: OrderStatus): boolean {
  return status === OrderStatusValues.FULFILLED || status === OrderStatusValues.PARTIALLY_FULFILLED;
}
