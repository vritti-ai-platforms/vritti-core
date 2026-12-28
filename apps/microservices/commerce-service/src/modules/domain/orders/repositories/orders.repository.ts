import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { aliasedTable, and, asc, desc, eq, getColumns, inArray, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { QueryBuilder } from '@vritti/api-sdk/drizzle-pg-core';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import {
  type B2bOrderTerms,
  b2bOrderTerms,
  type DeliveryShipmentStatus,
  deliveryAllocations,
  deliveryPackages,
  type InventoryTracking,
  inventoryItemSites,
  inventoryItems,
  inventoryItemUomConversions,
  type NewB2bOrderTerms,
  type NewOrderItem,
  type NewOrderItemComponent,
  type NewOrderItemPrice,
  type Order,
  type OrderItem,
  type OrderItemComponent,
  type OrderItemPrice,
  type OutboundDeliveryStatus,
  offeringBom,
  orderItemComponents,
  orderItemPrices,
  orderItems,
  orderManualPayments,
  orderNumberSeq,
  orders,
  outboundDeliveries,
  outboundDeliveryItems,
  UomSizeKindValues,
} from '@/db/schema';

// The unit an item is counted in by the piece, with what one usually comes to
const pieceSizes = aliasedTable(inventoryItemUomConversions, 'piece_sizes');

// The deliveries carrying lines of the order the outer query reads
const deliveriesOfOrder = new QueryBuilder()
  .selectDistinct({ id: outboundDeliveryItems.outboundDeliveryId })
  .from(outboundDeliveryItems)
  .innerJoin(orderItems, eq(orderItems.id, outboundDeliveryItems.orderItemId))
  .where(eq(orderItems.orderId, orders.id));

// The latest of those deliveries, as one column of it
const latestDeliveryColumn = (column: typeof outboundDeliveries.status | typeof outboundDeliveries.shipmentStatus) =>
  sql`(${new QueryBuilder()
    .select({ value: column })
    .from(outboundDeliveries)
    .where(inArray(outboundDeliveries.id, deliveriesOfOrder))
    .orderBy(desc(outboundDeliveries.createdAt))
    .limit(1)})`;

// Where the order's latest delivery stands: none until it has one
export interface OrderOutboundDeliveryState {
  deliveryStatus: OutboundDeliveryStatus | null;
  shipmentStatus: DeliveryShipmentStatus | null;
}

export type OrderCounts = {
  itemCount: number;
  manualPaymentCount: number;
};

// An order with what decides whether staff may still change it, and how much was paid towards it by hand
export type OrderWithState = Order &
  OrderOutboundDeliveryState & {
    // Stock set aside for the order's lines on its deliveries, and packages opened on them
    allocationCount: number;
    packageCount: number;
    // The payments staff recorded against it, in minor units of its currency
    paidAmount: bigint;
  };

// An order as the orders table lists it: how many packages it has, how many units were ordered, and its packed weight
// once every package is sealed
export type OrderTableRow = Order &
  OrderOutboundDeliveryState & {
    packageCount: number;
    itemQuantity: number;
    // Grams across its packages; null until it has packages and every one of them is sealed
    packedWeightGrams: number | null;
  };

// An inventory item a site carries, as a line copies it
export interface SiteInventoryItem {
  // The unit it is sold in when counted in pieces of its own weight, and what one usually comes to in the stock unit
  pieceUomId: string | null;
  usualPieceQty: number | null;
  id: string;
  name: string;
  sku: string;
  uomId: string;
  tracking: InventoryTracking;
}

@Injectable()
export class OrdersDomainRepository extends PrimaryBaseRepository<typeof orders> {
  constructor(database: PrimaryDatabaseService) {
    super(database, orders, { sequence: orderNumberSeq });
  }

  // Counts an order's items, throwing when it is out of reach
  async findCountsOrThrow(id: string): Promise<OrderCounts> {
    const counts = await this.findById<OrderCounts>(id, { select: this.counts() });
    if (!counts) throw new NotFoundException('Order not found.');
    return counts;
  }

  // Returns an order with the stock set aside for it, its packages and what was paid towards it by hand
  async findWithState(id: string): Promise<OrderWithState | undefined> {
    return this.findById<OrderWithState>(id, { select: this.stateSelection() });
  }

  // Returns one page of orders with their package count, units ordered and packed weight
  async findTablePage(options: {
    where?: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: OrderTableRow[]; count: number }> {
    return this.findAllAndCount<OrderTableRow>({ select: this.tableSelection(), ...options });
  }

  // Returns all line items for an order
  async findItemsByOrderId(orderId: string): Promise<OrderItem[]> {
    return this.db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  }

  // Returns what every line of an order is made of, as copied when the order was placed
  async findItemComponentsByOrderId(orderId: string): Promise<OrderItemComponent[]> {
    return this.db
      .select(getColumns(orderItemComponents))
      .from(orderItemComponents)
      .innerJoin(orderItems, eq(orderItems.id, orderItemComponents.orderItemId))
      .where(eq(orderItems.orderId, orderId))
      .orderBy(asc(orderItemComponents.sortOrder), asc(orderItemComponents.id));
  }

  // Creates multiple order line items
  async createItems(data: NewOrderItem[]): Promise<OrderItem[]> {
    if (data.length === 0) return [];
    return this.db.insert(orderItems).values(data).returning() as Promise<OrderItem[]>;
  }

  // Inserts the steps of the pricing scheme that priced the lines
  async createItemPrices(data: NewOrderItemPrice[]): Promise<void> {
    if (data.length === 0) return;
    await this.db.insert(orderItemPrices).values(data);
  }

  // Returns the pricing steps of an order's lines, each line's in the order the scheme worked them out
  findItemPrices(orderId: string): Promise<OrderItemPrice[]> {
    return this.db
      .select(getColumns(orderItemPrices))
      .from(orderItemPrices)
      .innerJoin(orderItems, eq(orderItems.id, orderItemPrices.orderItemId))
      .where(eq(orderItems.orderId, orderId))
      .orderBy(orderItemPrices.orderItemId, orderItemPrices.position);
  }

  // Inserts what lines are made of as given, for lines that name their stock themselves
  async createComponents(data: NewOrderItemComponent[]): Promise<void> {
    if (data.length === 0) return;
    await this.db.insert(orderItemComponents).values(data);
  }

  // Changes one line of an order
  async updateItem(itemId: string, data: Partial<NewOrderItem>): Promise<void> {
    await this.db.update(orderItems).set(data).where(eq(orderItems.id, itemId));
  }

  // Returns one line of an order, none when it is on another order
  async findItem(orderId: string, itemId: string): Promise<OrderItem | undefined> {
    const [row] = await this.db
      .select()
      .from(orderItems)
      .where(and(eq(orderItems.id, itemId), eq(orderItems.orderId, orderId)));
    return row;
  }

  // Returns which of the inventory items a line of the order is made of already
  async findInventoryItemIdsOnOrder(orderId: string, inventoryItemIds: string[]): Promise<string[]> {
    const rows = await this.db
      .selectDistinct({ inventoryItemId: orderItemComponents.inventoryItemId })
      .from(orderItemComponents)
      .innerJoin(orderItems, eq(orderItems.id, orderItemComponents.orderItemId))
      .where(and(eq(orderItems.orderId, orderId), inArray(orderItemComponents.inventoryItemId, inventoryItemIds)));
    return rows.map((row) => row.inventoryItemId);
  }

  // Returns the inventory items the site carries out of those given, leaving out the ones it does not carry
  async findSiteInventoryItems(inventoryItemIds: string[], siteId: string): Promise<SiteInventoryItem[]> {
    return this.db
      .select({
        id: inventoryItems.id,
        name: inventoryItems.name,
        sku: inventoryItems.sku,
        uomId: inventoryItems.uomId,
        tracking: inventoryItems.tracking,
        pieceUomId: pieceSizes.uomId,
        usualPieceQty: sql<
          number | null
        >`round(${pieceSizes.primaryUomQty}::numeric / ${pieceSizes.uomQty}, 3)`.mapWith(Number),
      })
      .from(inventoryItems)
      .innerJoin(
        inventoryItemSites,
        and(eq(inventoryItemSites.inventoryItemId, inventoryItems.id), eq(inventoryItemSites.siteId, siteId)),
      )
      .leftJoin(
        pieceSizes,
        and(
          eq(pieceSizes.inventoryItemId, inventoryItems.id),
          eq(pieceSizes.sizeKind, UomSizeKindValues.PIECES_BY_BATCH),
        ),
      )
      .where(inArray(inventoryItems.id, inventoryItemIds));
  }

  // Removes one line of an order, with what it is made of
  async deleteItem(itemId: string): Promise<void> {
    await this.db.delete(orderItems).where(eq(orderItems.id, itemId));
  }

  // Copies each line's variant bill of materials as it stands now onto the line, so the line keeps what it is made of
  // whatever later happens to the variant
  async createItemComponents(orderItemIds: string[]): Promise<void> {
    if (orderItemIds.length === 0) return;
    await this.db.insert(orderItemComponents).select(
      this.db
        .select({
          id: sql<string>`uuidv7()`.as('id'),
          organizationId: orderItems.organizationId,
          orderItemId: orderItems.id,
          inventoryItemId: offeringBom.inventoryItemId,
          uomId: offeringBom.uomId,
          quantity: offeringBom.quantity,
          usualStockQty: sql<
            number | null
          >`round(${offeringBom.quantity} * ${pieceSizes.primaryUomQty} / ${pieceSizes.uomQty}, 3)`.as(
            'usual_stock_qty',
          ),
          inventoryItemName: inventoryItems.name,
          inventoryItemSku: inventoryItems.sku,
          sortOrder: offeringBom.sortOrder,
          createdAt: sql<Date>`now()`.as('created_at'),
        })
        .from(orderItems)
        .innerJoin(offeringBom, eq(offeringBom.variantId, orderItems.offeringVariantId))
        .innerJoin(inventoryItems, eq(inventoryItems.id, offeringBom.inventoryItemId))
        .leftJoin(
          pieceSizes,
          and(
            eq(pieceSizes.inventoryItemId, offeringBom.inventoryItemId),
            eq(pieceSizes.uomId, offeringBom.uomId),
            eq(pieceSizes.sizeKind, UomSizeKindValues.PIECES_BY_BATCH),
          ),
        )
        .where(inArray(orderItems.id, orderItemIds)),
    );
  }

  // Records what a B2B order was placed on
  async createB2bTerms(data: NewB2bOrderTerms): Promise<void> {
    await this.db.insert(b2bOrderTerms).values(data);
  }

  // What a B2B order was placed on
  async findB2bTerms(orderId: string): Promise<B2bOrderTerms | undefined> {
    const [row] = await this.db.select().from(b2bOrderTerms).where(eq(b2bOrderTerms.orderId, orderId)).limit(1);
    return row;
  }

  // The B2B order a site of ours keeps for a PO, if it placed one
  async findByPurchaseOrderId(purchaseOrderId: string): Promise<Order | undefined> {
    const [row] = await this.db.select().from(orders).where(eq(orders.purchaseOrderId, purchaseOrderId)).limit(1);
    return row;
  }

  // Generates a sequential order number (RLS scopes the count to current site)
  async generateOrderNumber(): Promise<string> {
    const nextNumber = await this.nextSequenceValue();
    return `ORD-${String(nextNumber).padStart(5, '0')}`;
  }

  // Counts the rows each of an order's tabs lists from the order itself: its items and the payments staff recorded
  private counts() {
    return {
      itemCount: this.db.$count(orderItems, eq(orderItems.orderId, orders.id)),
      manualPaymentCount: this.db.$count(orderManualPayments, eq(orderManualPayments.orderId, orders.id)),
    };
  }

  // Where the order's latest delivery stands
  private deliveryState() {
    return {
      deliveryStatus: sql<OutboundDeliveryStatus | null>`${latestDeliveryColumn(outboundDeliveries.status)}`,
      shipmentStatus: sql<DeliveryShipmentStatus | null>`${latestDeliveryColumn(outboundDeliveries.shipmentStatus)}`,
    };
  }

  // The order's columns with its deliveries' package count, the units on its lines, and the packages' weight once all
  // are sealed
  private tableSelection() {
    return {
      ...getColumns(orders),
      ...this.deliveryState(),
      packageCount: this.db.$count(deliveryPackages, inArray(deliveryPackages.outboundDeliveryId, deliveriesOfOrder)),
      itemQuantity: sql<number>`coalesce((${new QueryBuilder()
        .select({ quantity: sql`sum(${orderItems.quantity})` })
        .from(orderItems)
        .where(eq(orderItems.orderId, orders.id))}), 0)`.mapWith(Number),
      packedWeightGrams: sql<number | null>`(${new QueryBuilder()
        .select({
          weight: sql`case when count(*) > 0 and count(*) = count(${deliveryPackages.sealedAt}) then sum(${deliveryPackages.weightGrams}) end`,
        })
        .from(deliveryPackages)
        .where(inArray(deliveryPackages.outboundDeliveryId, deliveriesOfOrder))})`.mapWith((value) =>
        value === null ? null : Number(value),
      ),
    };
  }

  // The order's columns with the stock set aside for its lines, its deliveries' packages and the sum of its recorded
  // payments
  private stateSelection() {
    return {
      ...getColumns(orders),
      ...this.deliveryState(),
      allocationCount: sql<number>`(${new QueryBuilder()
        .select({ count: sql`count(*)` })
        .from(deliveryAllocations)
        .innerJoin(outboundDeliveryItems, eq(outboundDeliveryItems.id, deliveryAllocations.outboundDeliveryItemId))
        .innerJoin(orderItems, eq(orderItems.id, outboundDeliveryItems.orderItemId))
        .where(eq(orderItems.orderId, orders.id))})`.mapWith(Number),
      packageCount: this.db.$count(deliveryPackages, inArray(deliveryPackages.outboundDeliveryId, deliveriesOfOrder)),
      paidAmount: sql<bigint>`coalesce((${new QueryBuilder()
        .select({ paid: sql`sum(${orderManualPayments.amount})` })
        .from(orderManualPayments)
        .where(eq(orderManualPayments.orderId, orders.id))}), 0)`.mapWith((value) => BigInt(value)),
    };
  }
}
