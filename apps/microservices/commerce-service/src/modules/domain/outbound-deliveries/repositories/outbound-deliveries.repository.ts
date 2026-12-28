import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq, getColumns, inArray, isNull, ne, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { QueryBuilder } from '@vritti/api-sdk/drizzle-pg-core';
import {
  CustomerBillingDocumentTypeValues,
  customerBilling,
  deliveryPackages,
  type InventoryTracking,
  inventoryItemSites,
  inventoryItems,
  type NewOutboundDelivery,
  type NewOutboundDeliveryItem,
  type NewOutboundDeliveryTransferTerms,
  OPEN_OUTBOUND_DELIVERY_STATUSES,
  type Order,
  type OutboundDelivery,
  type OutboundDeliveryItem,
  OutboundDeliveryStatusValues,
  type OutboundDeliveryTransferTerms,
  orderItems,
  orders,
  outboundDeliveries,
  outboundDeliveryItems,
  outboundDeliveryNumberSeq,
  outboundDeliveryTransferTerms,
  purchaseOrderItems,
  purchaseOrders,
} from '@/db/schema';

// What a delivery line is for: the order line of a sale or intercompany order, or the line of a PO from one of our sites
export interface OutboundDeliveryItemSource {
  orderId: string | null;
  orderNumber: string | null;
  purchaseOrderId: string | null;
  poNumber: string | null;
  // So many of the PO line's unit come to so many of the item's stock unit; null on a line of a sale
  orderedStockPerUnit: { uomQty: number; primaryUomQty: number } | null;
}

export type OutboundDeliveryItemRow = OutboundDeliveryItem & OutboundDeliveryItemSource;

// A delivery as the deliveries table lists it: its lines, packages and their weight once all are sealed, and the
// orders or POs it carries
export type OutboundDeliveryTableRow = OutboundDelivery & {
  itemCount: number;
  packageCount: number;
  // Grams across its packages; null until it has packages and every one of them is sealed
  packedWeightGrams: number | null;
  // The order or PO numbers it carries, in the order they joined it
  sourceNumbers: string[];
};

// The order a sale's delivery carries, as its packing and courier screens read it
export interface OutboundDeliverySaleOrder {
  orderId: string;
  orderNumber: string;
  channel: Order['channel'];
  paymentStatus: Order['paymentStatus'];
  totalAmount: bigint;
  currencyCode: string;
  needsReview: boolean;
}

// A delivery an order went out on, with the customer invoice it was billed on
export type OrderOutboundDeliveryRow = OutboundDelivery & { invoice: { id: string; invoiceNumber: string } | null };

// The order or PO numbers of the lines of the delivery the outer query reads
const sourceNumbers = sql<string[]>`coalesce((${new QueryBuilder()
  .select({
    numbers: sql`array_agg(distinct coalesce(${orders.orderNumber}, ${purchaseOrders.poNumber}))`,
  })
  .from(outboundDeliveryItems)
  .leftJoin(orderItems, eq(orderItems.id, outboundDeliveryItems.orderItemId))
  .leftJoin(orders, eq(orders.id, orderItems.orderId))
  .leftJoin(purchaseOrderItems, eq(purchaseOrderItems.id, outboundDeliveryItems.purchaseOrderItemId))
  .leftJoin(purchaseOrders, eq(purchaseOrders.id, purchaseOrderItems.purchaseOrderId))
  .where(eq(outboundDeliveryItems.outboundDeliveryId, outboundDeliveries.id))}), '{}')`;

@Injectable()
export class OutboundDeliveriesDomainRepository extends PrimaryBaseRepository<typeof outboundDeliveries> {
  constructor(database: PrimaryDatabaseService) {
    super(database, outboundDeliveries, { sequence: outboundDeliveryNumberSeq });
  }

  // Inserts a delivery at the site the transaction is in, numbered in the delivery sequence
  async createDelivery(data: Omit<NewOutboundDelivery, 'deliveryNumber'>): Promise<OutboundDelivery> {
    const number = await this.nextSequenceValue();
    const [row] = await this.db
      .insert(outboundDeliveries)
      .values({ ...data, deliveryNumber: `DLV-${String(number).padStart(5, '0')}` })
      .returning();
    return row;
  }

  // Inserts lines of a delivery
  async createItems(data: NewOutboundDeliveryItem[]): Promise<OutboundDeliveryItem[]> {
    if (data.length === 0) return [];
    return this.db.insert(outboundDeliveryItems).values(data).returning();
  }

  // Records what a delivery to another of our sites moves and bills by
  async createTransferTerms(data: NewOutboundDeliveryTransferTerms): Promise<void> {
    await this.db.insert(outboundDeliveryTransferTerms).values(data);
  }

  // Changes one line of a delivery
  async updateItem(id: string, data: Partial<NewOutboundDeliveryItem>): Promise<void> {
    await this.db.update(outboundDeliveryItems).set(data).where(eq(outboundDeliveryItems.id, id));
  }

  // Updates a delivery only while it still has the status, shipment status and hold given, saying whether it did
  async updateInState(
    id: string,
    state: Pick<OutboundDelivery, 'status' | 'shipmentStatus' | 'onHold'>,
    data: Partial<NewOutboundDelivery>,
  ): Promise<boolean> {
    const { count } = await this.updateMany(
      and(
        eq(outboundDeliveries.id, id),
        eq(outboundDeliveries.status, state.status),
        state.shipmentStatus
          ? eq(outboundDeliveries.shipmentStatus, state.shipmentStatus)
          : isNull(outboundDeliveries.shipmentStatus),
        eq(outboundDeliveries.onHold, state.onHold),
      ) as SQL,
      data,
    );
    return count > 0;
  }

  // Returns one delivery locked for the caller's transaction
  async findByIdForUpdate(id: string): Promise<OutboundDelivery | undefined> {
    const [row] = await this.db.select().from(outboundDeliveries).where(eq(outboundDeliveries.id, id)).for('update');
    return row;
  }

  // Returns one page of deliveries with their line and package counts, packed weight and what they carry
  findTablePage(options: {
    where?: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: OutboundDeliveryTableRow[]; count: number }> {
    return this.findAllAndCount<OutboundDeliveryTableRow>({ select: this.tableSelection(), ...options });
  }

  // Counts the site's deliveries by status
  async countByStatus(): Promise<{ status: OutboundDelivery['status']; count: number }[]> {
    return this.db
      .select({ status: outboundDeliveries.status, count: sql<number>`count(*)`.mapWith(Number) })
      .from(outboundDeliveries)
      .groupBy(outboundDeliveries.status);
  }

  // Every line of a delivery with the order or PO it is for, in the order they joined
  async findItemRows(deliveryId: string): Promise<OutboundDeliveryItemRow[]> {
    const rows = await this.db
      .select({
        ...getColumns(outboundDeliveryItems),
        orderId: orders.id,
        orderNumber: orders.orderNumber,
        purchaseOrderId: purchaseOrders.id,
        poNumber: purchaseOrders.poNumber,
        orderedStockPerUnit: { uomQty: purchaseOrderItems.uomQty, primaryUomQty: purchaseOrderItems.primaryUomQty },
      })
      .from(outboundDeliveryItems)
      .leftJoin(orderItems, eq(orderItems.id, outboundDeliveryItems.orderItemId))
      .leftJoin(orders, eq(orders.id, orderItems.orderId))
      .leftJoin(purchaseOrderItems, eq(purchaseOrderItems.id, outboundDeliveryItems.purchaseOrderItemId))
      .leftJoin(purchaseOrders, eq(purchaseOrders.id, purchaseOrderItems.purchaseOrderId))
      .where(eq(outboundDeliveryItems.outboundDeliveryId, deliveryId))
      .orderBy(asc(outboundDeliveryItems.createdAt), asc(outboundDeliveryItems.id));
    return rows;
  }

  // What a delivery to another of our sites moves and bills by
  async findTransferTerms(deliveryId: string): Promise<OutboundDeliveryTransferTerms | undefined> {
    const [row] = await this.db
      .select()
      .from(outboundDeliveryTransferTerms)
      .where(eq(outboundDeliveryTransferTerms.outboundDeliveryId, deliveryId))
      .limit(1);
    return row;
  }

  // The order a sale's delivery carries, if it carries one
  async findSaleOrder(deliveryId: string): Promise<OutboundDeliverySaleOrder | undefined> {
    const [row] = await this.db
      .selectDistinct({
        orderId: orders.id,
        orderNumber: orders.orderNumber,
        channel: orders.channel,
        paymentStatus: orders.paymentStatus,
        totalAmount: orders.totalAmount,
        currencyCode: orders.currencyCode,
        needsReview: orders.needsReview,
      })
      .from(outboundDeliveryItems)
      .innerJoin(orderItems, eq(orderItems.id, outboundDeliveryItems.orderItemId))
      .innerJoin(orders, eq(orders.id, orderItems.orderId))
      .where(eq(outboundDeliveryItems.outboundDeliveryId, deliveryId))
      .limit(1);
    return row;
  }

  // The ids of the orders whose lines a delivery carries
  async findOrderIds(deliveryId: string): Promise<string[]> {
    const rows = await this.db
      .selectDistinct({ orderId: orderItems.orderId })
      .from(outboundDeliveryItems)
      .innerJoin(orderItems, eq(orderItems.id, outboundDeliveryItems.orderItemId))
      .where(eq(outboundDeliveryItems.outboundDeliveryId, deliveryId));
    return rows.map((row) => row.orderId);
  }

  // The ids of the POs whose lines a delivery carries
  async findPurchaseOrderIds(deliveryId: string): Promise<string[]> {
    const rows = await this.db
      .selectDistinct({ purchaseOrderId: purchaseOrderItems.purchaseOrderId })
      .from(outboundDeliveryItems)
      .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.id, outboundDeliveryItems.purchaseOrderItemId))
      .where(eq(outboundDeliveryItems.outboundDeliveryId, deliveryId));
    return rows.map((row) => row.purchaseOrderId);
  }

  // The deliveries carrying lines of an order, first first, with the customer invoice each was billed on
  findForOrder(orderId: string): Promise<OrderOutboundDeliveryRow[]> {
    return this.db
      .select({
        ...getColumns(outboundDeliveries),
        invoice: sql<OrderOutboundDeliveryRow['invoice']>`case when ${customerBilling.id} is null then null
          else json_build_object('id', ${customerBilling.id}, 'invoiceNumber', ${customerBilling.invoiceNumber}) end`,
      })
      .from(outboundDeliveries)
      .leftJoin(
        customerBilling,
        and(
          eq(customerBilling.outboundDeliveryId, outboundDeliveries.id),
          eq(customerBilling.documentType, CustomerBillingDocumentTypeValues.INVOICE),
        ),
      )
      .where(
        inArray(
          outboundDeliveries.id,
          new QueryBuilder()
            .select({ id: outboundDeliveryItems.outboundDeliveryId })
            .from(outboundDeliveryItems)
            .innerJoin(orderItems, eq(orderItems.id, outboundDeliveryItems.orderItemId))
            .where(eq(orderItems.orderId, orderId)),
        ),
      )
      .orderBy(asc(outboundDeliveries.createdAt));
  }

  // The lines on deliveries not yet gone or cancelled for the PO lines given, with their delivery
  findOpenItemsOfPurchaseOrderItems(
    purchaseOrderItemIds: string[],
  ): Promise<{ item: OutboundDeliveryItem; delivery: OutboundDelivery }[]> {
    if (purchaseOrderItemIds.length === 0) return Promise.resolve([]);
    return this.db
      .select({ item: getColumns(outboundDeliveryItems), delivery: getColumns(outboundDeliveries) })
      .from(outboundDeliveryItems)
      .innerJoin(outboundDeliveries, eq(outboundDeliveries.id, outboundDeliveryItems.outboundDeliveryId))
      .where(
        and(
          inArray(outboundDeliveryItems.purchaseOrderItemId, purchaseOrderItemIds),
          inArray(outboundDeliveries.status, OPEN_OUTBOUND_DELIVERY_STATUSES),
        ),
      );
  }

  // How much of each PO line given sits on deliveries that went or still may go — every one not cancelled or taken back
  async findDeliveredOrOpenQuantities(purchaseOrderItemIds: string[]): Promise<Map<string, number>> {
    if (purchaseOrderItemIds.length === 0) return new Map();
    const rows = await this.db
      .select({
        purchaseOrderItemId: sql<string>`${outboundDeliveryItems.purchaseOrderItemId}`,
        quantity: sql<number>`sum(${outboundDeliveryItems.quantity})`.mapWith(Number),
      })
      .from(outboundDeliveryItems)
      .innerJoin(outboundDeliveries, eq(outboundDeliveries.id, outboundDeliveryItems.outboundDeliveryId))
      .where(
        and(
          inArray(outboundDeliveryItems.purchaseOrderItemId, purchaseOrderItemIds),
          ne(outboundDeliveries.status, OutboundDeliveryStatusValues.CANCELLED),
          isNull(outboundDeliveries.reversedAt),
        ),
      )
      .groupBy(outboundDeliveryItems.purchaseOrderItemId);
    return new Map(rows.map((row) => [row.purchaseOrderItemId, row.quantity]));
  }

  // The inventory items the site carries out of those given, with their stock unit and tracking
  findSiteInventoryItems(
    inventoryItemIds: string[],
    siteId: string,
  ): Promise<{ id: string; name: string; sku: string; tracking: InventoryTracking }[]> {
    if (inventoryItemIds.length === 0) return Promise.resolve([]);
    return this.db
      .select({
        id: inventoryItems.id,
        name: inventoryItems.name,
        sku: inventoryItems.sku,
        tracking: inventoryItems.tracking,
      })
      .from(inventoryItems)
      .innerJoin(
        inventoryItemSites,
        and(eq(inventoryItemSites.inventoryItemId, inventoryItems.id), eq(inventoryItemSites.siteId, siteId)),
      )
      .where(inArray(inventoryItems.id, inventoryItemIds));
  }

  // The delivery a courier booking carried, if one left on it
  async findByLogisticsShipmentId(logisticsShipmentId: string): Promise<OutboundDelivery | undefined> {
    const [row] = await this.db
      .select()
      .from(outboundDeliveries)
      .where(eq(outboundDeliveries.logisticsShipmentId, logisticsShipmentId))
      .limit(1);
    return row;
  }

  // Removes lines of a delivery, once nothing is set aside for them
  async deleteItems(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    await this.db.delete(outboundDeliveryItems).where(inArray(outboundDeliveryItems.id, ids));
  }

  // The delivery's columns with its line and package counts, its packages' weight once all are sealed, and what it carries
  private tableSelection() {
    return {
      ...getColumns(outboundDeliveries),
      itemCount: this.db.$count(
        outboundDeliveryItems,
        eq(outboundDeliveryItems.outboundDeliveryId, outboundDeliveries.id),
      ),
      packageCount: this.db.$count(deliveryPackages, eq(deliveryPackages.outboundDeliveryId, outboundDeliveries.id)),
      packedWeightGrams: sql<number | null>`(${new QueryBuilder()
        .select({
          weight: sql`case when count(*) > 0 and count(*) = count(${deliveryPackages.sealedAt}) then sum(${deliveryPackages.weightGrams}) end`,
        })
        .from(deliveryPackages)
        .where(eq(deliveryPackages.outboundDeliveryId, outboundDeliveries.id))})`.mapWith((value) =>
        value === null ? null : Number(value),
      ),
      sourceNumbers,
    };
  }
}
