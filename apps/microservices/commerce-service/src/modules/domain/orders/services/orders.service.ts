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
import _ from '@vritti/api-sdk/lodash';
import { type CurrencyAmountDto, type CurrencyCode, majorToMinor } from '@vritti/api-sdk/money';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  type B2bOrderTerms,
  type DeliveryShipmentStatus,
  type FrozenPriceStep,
  InventoryTrackingValues,
  type NewB2bOrderTerms,
  type NewOrder,
  type NewOrderItemPrice,
  type Order,
  type OrderItem,
  type OrderItemComponent,
  type OrderPaymentStatus,
  OrderPaymentStatusValues,
  OrderSourceValues,
  type OrderStatus,
  OrderStatusValues,
  OrderTypeValues,
  orders,
} from '@/db/schema';
import { OrderB2bDto, OrderDetailDto, OrderDto, OrderItemDto, OrderTableRowDto } from '../dto/entity/order.dto';
import { OrderCountsDto } from '../dto/entity/order-counts.dto';
import type { AddOrderItemLineDto, AddOrderItemsDto } from '../dto/request/add-order-items.dto';
import type { CreateOrderInput } from '../dto/request/create-order.dto';
import type { CheckoutOrderInput, PaidOrderInput } from '../dto/request/paid-order-input.dto';
import type { PurchaseOrderOrderInput } from '../dto/request/purchase-order-order-input.dto';
import type { RemoveOrderItemDto } from '../dto/request/remove-order-item.dto';
import type { UpdateOrderChargesDto } from '../dto/request/update-order-charges.dto';
import type { UpdateOrderItemDto } from '../dto/request/update-order-item.dto';
import { type OrderEditLock, OrderEditLockValues, orderChargesLock, orderItemsLock } from '../order-editing';
import { CANCELLED_STATUSES, HANDED_OVER_STATUSES, isOpenToStaff, ORDER_STATUS_TRANSITIONS } from '../order-flow';
import { lineAmounts, type OrderLineAmounts, orderTotals } from '../order-totals';
import { OrdersDomainRepository, type OrderWithState, type SiteInventoryItem } from '../repositories/orders.repository';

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
    paymentStatus: { column: orders.paymentStatus, type: 'string' },
    channel: { column: orders.channel, type: 'string' },
    type: { column: orders.type, type: 'string' },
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

  // Places the order a site of ours keeps for a PO another of our companies sent it, at the site the transaction is in,
  // under the sales organization and channel it supplies our other sites through: the buying legal entity's party, one
  // line per PO line for the product the catalog sells the item as, counted in the item's stock unit and made of the
  // item itself, at the catalog's price before tax with the pricing steps behind it — tax comes on its billing. It holds what is sold and billed; the goods move on deliveries
  // made from the PO. Refused when the site does not carry an item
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
      paymentStatus: null,
      partyId: input.partyId,
      customerName: input.receivingSiteName,
      customerPhone: null,
      shipmentAddress: input.receivingAddress,
      purchaseOrderId: input.purchaseOrderId,
      salesOrganizationId: input.salesOrganizationId,
      distributionChannelId: input.distributionChannelId,
      notes: null,
      currencyCode: input.currencyCode,
      ...totals,
      serviceCharge: 0n,
      deliveryCharge: 0n,
      discountAmount: 0n,
    });
    const created = await this.repository.createItems(
      lines.map(({ line, amounts }) => ({
        orderId: order.id,
        purchaseOrderItemId: line.purchaseOrderItemId,
        offeringId: line.offeringId,
        offeringVariantId: line.offeringVariantId,
        name: line.name,
        code: line.code,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        taxRate: 0,
        ...amounts,
      })),
    );
    const itemByPoItem = new Map(lines.map(({ line, item }) => [line.purchaseOrderItemId, { item, line }]));
    await this.repository.createComponents(
      created.flatMap((row) => {
        const made = row.purchaseOrderItemId ? itemByPoItem.get(row.purchaseOrderItemId) : undefined;
        return made
          ? [
              {
                orderItemId: row.id,
                inventoryItemId: made.item.id,
                uomId: made.item.uomId,
                quantity: made.line.stockUnitsPerSalesUnit,
                inventoryItemName: made.item.name,
                inventoryItemSku: made.item.sku,
              },
            ]
          : [];
      }),
    );
    const stepsOf = new Map(input.lines.map((line) => [line.purchaseOrderItemId, line.priceSteps]));
    await this.repository.createItemPrices(
      created.flatMap((row) => {
        const steps = row.purchaseOrderItemId ? stepsOf.get(row.purchaseOrderItemId) : undefined;
        return steps ? steps.map((step, position) => toItemPrice(row.id, step, position)) : [];
      }),
    );
    this.logger.log(`Placed intercompany order ${order.orderNumber} for ${input.poNumber}`);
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
          uomId: item.pieceUomId === null ? item.uomId : item.pieceUomId,
          quantity: 1,
          usualStockQty: item.usualPieceQty,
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

  // Moves the order to a status staff may set by hand: cancelling it, or a return once the customer has it. The shipment
  // status is that of the delivery it went out on, none for one nobody ships or that has not gone. A paused order only
  // takes a cancellation. Cancelling cancels what is still to go of every line
  async updateStatus(
    id: string,
    status: OrderStatus,
    shipmentStatus: DeliveryShipmentStatus | null,
  ): Promise<OrderDto> {
    const existing = await this.requireOrderWithState(id);
    if (existing.type === OrderTypeValues.B2B) throw followsPurchaseOrder(existing);
    if (existing.onHold && !CANCELLED_STATUSES.includes(status)) throw onHold();
    if (!ORDER_STATUS_TRANSITIONS[existing.status].includes(status) || HANDED_OVER_STATUSES.includes(status)) {
      throw new BadRequestException({
        label: 'Status Change Not Allowed',
        detail: `An order that is ${existing.status} cannot be moved to ${status}.`,
      });
    }
    if (!isOpenToStaff(status, shipmentStatus)) {
      throw new BadRequestException({
        label: 'Status Change Not Allowed',
        detail:
          status === OrderStatusValues.CANCELLED_AFTER_FULFILLMENT
            ? 'This order has been delivered. Start a return instead of cancelling it.'
            : 'A return can start only after the order has been delivered.',
      });
    }

    const patch: Partial<NewOrder> = { status };
    if (CANCELLED_STATUSES.includes(status)) {
      Object.assign(patch, { cancelledAt: new Date(), cancelledByCustomer: false, onHold: false, holdReason: null });
      if (status === OrderStatusValues.CANCELLED_BEFORE_FULFILLMENT) await this.cancelOpenQuantities(existing.id);
    }
    const entity = await this.repository.update(existing.id, patch);
    this.logger.log(`Order ${entity.orderNumber} status ${existing.status} -> ${entity.status}`);
    return OrderDto.from({ ...entity, deliveryStatus: existing.deliveryStatus, shipmentStatus });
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

  // Records what a B2B order was placed on, in the caller's transaction
  async recordB2bTerms(data: NewB2bOrderTerms): Promise<void> {
    await this.repository.createB2bTerms(data);
  }

  // Records what one of the order's deliveries took as it left, in the caller's transaction: each line delivered that
  // much more and, when the rest of a shop order's lines does not follow, what did not go cancelled. The order is done
  // once nothing is left to go — in full, or in part with the rest cancelled — and with its customer at once when nobody
  // ships it
  async applyGoodsIssue(
    orderId: string,
    shipped: Map<string, number>,
    options: { cancelRest: boolean; handedToCustomer: boolean },
  ): Promise<void> {
    const order = await this.requireOrder(orderId);
    for (const item of await this.repository.findItemsByOrderId(order.id)) {
      const delivered = new Decimal(item.deliveredQuantity).plus(shipped.get(item.id) ?? 0);
      const cancelled = options.cancelRest
        ? new Decimal(item.quantity).minus(delivered)
        : new Decimal(item.cancelledQuantity);
      await this.repository.updateItem(item.id, {
        deliveredQuantity: delivered.toNumber(),
        cancelledQuantity: Decimal.max(cancelled, 0).toNumber(),
      });
    }
    const patch = await this.settledPatch(order);
    if (options.handedToCustomer && HANDED_OVER_STATUSES.includes(patch.status ?? order.status)) {
      Object.assign(patch, this.deliveredPatch(order));
    }
    if (Object.keys(patch).length > 0) await this.repository.update(order.id, patch);
  }

  // Brings an order's lines to what they came to by the weight that left, in the caller's transaction: each line and the
  // order's total move by the difference given. What an order already paid through the gateway comes to less is owed
  // back to its customer
  async applyWeighedAmounts(orderId: string, differences: Map<string, OrderLineAmounts>): Promise<void> {
    const order = await this.requireOrder(orderId);
    for (const item of await this.repository.findItemsByOrderId(order.id)) {
      const difference = differences.get(item.id);
      if (!difference) continue;
      await this.repository.updateItem(item.id, {
        subtotal: item.subtotal + difference.subtotal,
        taxAmount: item.taxAmount + difference.taxAmount,
        total: item.total + difference.total,
      });
    }
    await this.applyTotals(order);
    const lighter = [...differences.values()].reduce((sum, difference) => sum - difference.total, 0n);
    if (order.paymentIntentId === null || lighter <= 0n) return;
    await this.repository.update(order.id, { refundDueAmount: order.refundDueAmount + lighter });
  }

  // Records where the refund of what a paid order came to less stands, in the gateway's words: taken, or refused with the
  // money still owed
  async recordPartRefund(orderId: string, refund: { amount: bigint; refused: boolean }): Promise<void> {
    const order = await this.requireOrder(orderId);
    await this.repository.update(order.id, {
      paymentStatus: refund.refused
        ? OrderPaymentStatusValues.REFUND_FAILED
        : OrderPaymentStatusValues.PARTIALLY_REFUNDED,
      refundDueAmount: refund.refused ? refund.amount : 0n,
    });
  }

  // Records that the customer has what the order's delivery brought: the moment, and the money collected at the door
  async markDelivered(orderId: string): Promise<void> {
    const order = await this.requireOrder(orderId);
    if (order.deliveredAt) return;
    await this.repository.update(order.id, this.deliveredPatch(order));
  }

  // Takes back what a delivery of the order took after it left, in the caller's transaction: each line delivered that
  // much less, and the order waits for it to go again
  async applyTakeBack(orderId: string, takenBack: Map<string, number>): Promise<void> {
    const order = await this.requireOrder(orderId);
    for (const item of await this.repository.findItemsByOrderId(order.id)) {
      const quantity = takenBack.get(item.id);
      if (quantity === undefined) continue;
      await this.repository.updateItem(item.id, {
        deliveredQuantity: new Decimal(item.deliveredQuantity).minus(quantity).toNumber(),
      });
    }
    const patch = await this.settledPatch(order);
    if (Object.keys(patch).length > 0) await this.repository.update(order.id, patch);
  }

  // Brings an intercompany order's lines to what its PO still orders of each — given in the item's stock unit and
  // counted here in each line's sales unit — in the caller's transaction, never below what its deliveries took. An
  // order with nothing left to go is done: fulfilled once something went, cancelled otherwise
  async followPurchaseOrder(order: Order, dues: Map<string, number>): Promise<void> {
    const items = await this.repository.findItemsByOrderId(order.id);
    const stockDues = new Map(
      items.map((item) => {
        const due = item.purchaseOrderItemId === null ? undefined : dues.get(item.purchaseOrderItemId);
        if (due === undefined) {
          throw new InternalServerErrorException(`${order.orderNumber} has a line its PO doesn't.`);
        }
        return [item.id, due] as const;
      }),
    );
    const salesDues = await this.salesQuantitiesOf(order.id, stockDues);
    const dueOf = (item: OrderItem): number => {
      const due = salesDues.get(item.id);
      if (due === undefined) throw new InternalServerErrorException(`${order.orderNumber} has a line made of nothing.`);
      return due;
    };
    const below = items.filter((item) => new Decimal(dueOf(item)).lt(item.deliveredQuantity));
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
    const patch = await this.settledPatch(order);
    if (patch.status === OrderStatusValues.CANCELLED_BEFORE_FULFILLMENT) patch.cancelledAt = new Date();
    if (Object.keys(patch).length > 0) await this.repository.update(order.id, patch);
  }

  // Counts stock of the one item each given line of an order is made of in the line's sales unit, by line; a line made
  // of several items, or of none, is left out
  async salesQuantitiesOf(orderId: string, stockByItem: Map<string, number>): Promise<Map<string, number>> {
    const components = _.groupBy(await this.repository.findItemComponentsByOrderId(orderId), 'orderItemId');
    return new Map(
      [...stockByItem].flatMap(([orderItemId, stock]) => {
        const made = components[orderItemId];
        return made && made.length === 1
          ? [[orderItemId, new Decimal(stock).dividedBy(made[0].quantity).toDecimalPlaces(3).toNumber()] as const]
          : [];
      }),
    );
  }

  // Pauses an order that still waits to go; its delivery pauses with it, which the caller sees to, and nothing moves
  // until the hold is lifted
  async hold(id: string, reason: string): Promise<OrderDto> {
    const existing = await this.requireOrderWithState(id);
    if (existing.type === OrderTypeValues.B2B) throw followsPurchaseOrder(existing);
    if (existing.onHold) {
      throw new ConflictException({ label: 'Already On Hold', detail: 'This order is already on hold.' });
    }
    if (existing.status !== OrderStatusValues.UNFULFILLED) {
      throw new BadRequestException({
        label: 'Cannot Hold Order',
        detail: 'Only an order that has not been handed over can be put on hold.',
      });
    }
    const entity = await this.repository.update(id, { onHold: true, holdReason: reason });
    this.logger.log(`Order ${entity.orderNumber} put on hold`);
    return OrderDto.from({
      ...entity,
      deliveryStatus: existing.deliveryStatus,
      shipmentStatus: existing.shipmentStatus,
    });
  }

  // Lifts the hold; the order and its delivery carry on from where they were paused
  async releaseHold(id: string): Promise<OrderDto> {
    const existing = await this.requireOrderWithState(id);
    if (!existing.onHold) {
      throw new ConflictException({ label: 'Not On Hold', detail: 'This order is not on hold.' });
    }
    const entity = await this.repository.update(id, { onHold: false, holdReason: null });
    this.logger.log(`Order ${entity.orderNumber} hold lifted`);
    return OrderDto.from({
      ...entity,
      deliveryStatus: existing.deliveryStatus,
      shipmentStatus: existing.shipmentStatus,
    });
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
    const lines = input.lines;
    // A line's value before tax is what it is charged at less the tax in it
    const totalAmount = lines.reduce((sum, line) => sum + line.lineTotal, 0n);
    const taxAmount = lines.reduce((sum, line) => sum + line.taxValue, 0n);
    const subtotal = totalAmount - taxAmount;

    return this.repository.transaction(async () => {
      const orderNumber = await this.repository.generateOrderNumber();
      const order = await this.repository.create({
        orderNumber,
        type: input.type,
        channel: OrderSourceValues.ONLINE,
        status: OrderStatusValues.UNFULFILLED,
        paymentStatus: payment.paymentStatus,
        partyId: input.partyId,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        shipmentAddress: input.shipmentAddress,
        notes: input.notes,
        checkoutId: input.checkoutId,
        salesOrganizationId: input.salesOrganizationId,
        distributionChannelId: input.distributionChannelId,
        currencyCode: input.currencyCode,
        exchangeRate: input.exchangeRate,
        subtotal,
        taxAmount,
        serviceCharge: 0n,
        deliveryCharge: 0n,
        discountAmount: 0n,
        totalAmount,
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
          taxAmount: line.taxValue,
          subtotal: line.lineTotal - line.taxValue,
          total: line.lineTotal,
        })),
      );
      await this.repository.createItemComponents(items.map((item) => item.id));
      // A checkout holds a variant once, so a line is found again by its code
      const itemIdByCode = new Map(items.map((item) => [item.code, item.id]));
      await this.repository.createItemPrices(
        lines.flatMap((line) => {
          const orderItemId = itemIdByCode.get(line.code);
          return orderItemId ? line.priceSteps.map((step, position) => toItemPrice(orderItemId, step, position)) : [];
        }),
      );
      return order;
    });
  }

  private async requireOrder(id: string): Promise<Order> {
    const existing = await this.repository.findById(id);
    if (!existing) throw new NotFoundException('Order not found.');
    return existing;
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
    const [itemRows, priceRows] = await Promise.all([
      this.repository.findItemsByOrderId(id),
      this.repository.findItemPrices(id),
    ]);
    const terms = entity.type === OrderTypeValues.B2B ? await this.findB2bTermsOrThrow(id) : null;
    return OrderDetailDto.fromDetail(
      entity,
      itemRows.map((item) =>
        OrderItemDto.from(
          item,
          priceRows.filter((price) => price.orderItemId === item.id),
        ),
      ),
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

  // What every line of the order is made of, as copied when it was placed
  findItemComponents(orderId: string): Promise<OrderItemComponent[]> {
    return this.repository.findItemComponentsByOrderId(orderId);
  }

  // The intercompany order a site of ours keeps for a PO, if it placed one
  findB2bByPurchaseOrder(purchaseOrderId: string): Promise<Order | undefined> {
    return this.repository.findByPurchaseOrderId(purchaseOrderId);
  }

  // Loads an order's row, throwing when it is out of reach
  findRowOrThrow(id: string): Promise<Order> {
    return this.requireOrder(id);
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

  // The status the order's lines now settle it at, with when it got there: waiting while nothing went, done in full or
  // in part once nothing is left to go — cancelled when nothing went at all — and partly delivered between. Empty when
  // the order already stands there
  private async settledPatch(order: Order): Promise<Partial<NewOrder>> {
    const items = await this.repository.findItemsByOrderId(order.id);
    const delivered = items.some((item) => new Decimal(item.deliveredQuantity).gt(0));
    const open = items.some((item) =>
      new Decimal(item.quantity).gt(new Decimal(item.deliveredQuantity).plus(item.cancelledQuantity)),
    );
    const cancelled = items.some((item) => new Decimal(item.cancelledQuantity).gt(0));
    let status: OrderStatus = OrderStatusValues.FULFILLED;
    if (!delivered) {
      status = open ? OrderStatusValues.UNFULFILLED : OrderStatusValues.CANCELLED_BEFORE_FULFILLMENT;
    } else if (open || cancelled) {
      status = OrderStatusValues.PARTIALLY_FULFILLED;
    }
    if (status === order.status) return {};
    const patch: Partial<NewOrder> = { status };
    if (!open && delivered) patch.fulfilledAt = new Date();
    if (status === OrderStatusValues.UNFULFILLED) patch.fulfilledAt = null;
    return patch;
  }

  // Cancels what is still to go of every line of the order
  private async cancelOpenQuantities(orderId: string): Promise<void> {
    for (const item of await this.repository.findItemsByOrderId(orderId)) {
      await this.repository.updateItem(item.id, {
        cancelledQuantity: new Decimal(item.quantity).minus(item.deliveredQuantity).toNumber(),
      });
    }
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

function onHold(): ConflictException {
  return new ConflictException({
    label: 'Order On Hold',
    detail: 'This order is on hold. Lift the hold before changing it.',
  });
}

// Refuses a change to an order another of our companies placed, which follows its purchase order
function followsPurchaseOrder(order: Pick<Order, 'orderNumber'>): ConflictException {
  return new ConflictException({
    label: 'Follows Its Purchase Order',
    detail: `${order.orderNumber} was placed by another of our companies; it changes with their purchase order.`,
  });
}

// A pricing step a checkout kept as a row of the order line it priced, its amounts back in minor units
function toItemPrice(orderItemId: string, step: FrozenPriceStep, position: number): NewOrderItemPrice {
  return {
    orderItemId,
    position,
    stepNumber: step.stepNumber,
    kind: step.kind,
    priceElementId: step.priceElementId,
    catalogPriceRecordId: step.recordId,
    taxComponentId: step.taxComponentId,
    name: step.name,
    basis: step.basis === null ? null : BigInt(step.basis),
    percent: step.percent,
    rate: step.rate === null ? null : BigInt(step.rate),
    value: BigInt(step.value),
    isReplaced: step.isReplaced,
    isStatistical: step.isStatistical,
    isExcluded: step.isExcluded,
    isTax: step.isTax,
  };
}
