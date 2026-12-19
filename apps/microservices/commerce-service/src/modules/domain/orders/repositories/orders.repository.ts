import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import {
  and,
  asc,
  desc,
  eq,
  getColumns,
  gt,
  inArray,
  isNotNull,
  isNull,
  type SQL,
  sql,
} from '@vritti/api-sdk/drizzle-orm';
import { alias, QueryBuilder } from '@vritti/api-sdk/drizzle-pg-core';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import {
  type B2bOrderTerms,
  b2bOrderTerms,
  type InventoryTracking,
  inventoryItemLots,
  inventoryItemQuants,
  inventoryItemSerials,
  inventoryItemSites,
  inventoryItems,
  LocationRoleValues,
  locations,
  type NewB2bOrderTerms,
  type NewOrder,
  type NewOrderItem,
  type NewOrderItemComponent,
  type NewOrderItemQuantAllocation,
  type Order,
  type OrderItem,
  type OrderItemComponent,
  type OrderItemQuantAllocation,
  offeringBom,
  orderItemComponents,
  orderItemQuantAllocations,
  orderItems,
  orderManualPayments,
  orderNumberSeq,
  orderPackageItems,
  orderPackages,
  orders,
  uom,
} from '@/db/schema';

// One allocation of an order as the packer reads it: what to pick, how much, and where it is stored
export interface PickAllocationRow {
  id: string;
  orderItemId: string | null;
  orderPackageInventoryItemId: string | null;
  inventoryItemId: string;
  inventoryItemName: string;
  inventoryItemSku: string | null;
  uomSymbol: string | null;
  quantId: string;
  quantity: number;
  locationId: string;
  locationName: string | null;
  locationPath: string | null;
  locationSortOrder: number | null;
  zoneName: string | null;
  zoneSortOrder: number | null;
  lotNumber: string | null;
  expiryDate: string | null;
  serialId: string | null;
  serialNumber: string | null;
  packedAt: Date | null;
  issuedAt: Date | null;
  verifiedAt: Date | null;
}

export type OrderCounts = {
  itemCount: number;
  manualPaymentCount: number;
};

// An order with what decides whether staff may still change it, and how much was paid towards it by hand
export type OrderWithState = Order & {
  // Stock set aside for the order, and packages opened for it
  allocationCount: number;
  packageCount: number;
  // The payments staff recorded against it, in minor units of its currency
  paidAmount: bigint;
};

// An order as the orders table lists it: how many packages it has, how many units were ordered, and its packed weight
// once every package is sealed
export type OrderTableRow = Order & {
  packageCount: number;
  itemQuantity: number;
  // Grams across its packages; null until it has packages and every one of them is sealed
  packedWeightGrams: number | null;
};

// An inventory item a site carries, as a line copies it
export interface SiteInventoryItem {
  id: string;
  name: string;
  sku: string;
  uomId: string;
  tracking: InventoryTracking;
}

// Stock a B2B delivery took: the quant it left, how much, and what moves with it to the other site
export interface ShippedStockRow {
  orderItemId: string;
  inventoryItemId: string;
  uomId: string;
  tracking: InventoryTracking;
  quantId: string;
  quantity: number;
  lotId: string | null;
  supplierId: string | null;
  unitCost: bigint;
}

// One pick of an order that still has units to pack, as the Not packed table lists it
export interface NotPackedRow {
  allocationId: string;
  orderItemId: string;
  lineName: string;
  inventoryItemId: string;
  name: string;
  sku: string | null;
  uomSymbol: string | null;
  locationName: string | null;
  locationPath: string | null;
  zoneName: string | null;
  lotNumber: string | null;
  serialId: string | null;
  serialNumber: string | null;
  quantity: number;
  packedQuantity: number;
  leftQuantity: number;
}

// The deepest zone on the path of the location joined beside it, itself when it is one
const zone = alias(locations, 'zone');
const zoneCandidate = alias(locations, 'zone_candidate');
const nearestZoneId = new QueryBuilder()
  .select({ id: zoneCandidate.id })
  .from(zoneCandidate)
  .where(
    and(
      eq(zoneCandidate.siteId, locations.siteId),
      eq(zoneCandidate.locationRole, LocationRoleValues.ZONE),
      sql`${zoneCandidate.path} @> ${locations.path}`,
    ),
  )
  .orderBy(sql`commerce.nlevel(${zoneCandidate.path}) desc`)
  .limit(1);

// How much of the allocation joined beside it sits in packages, and how much of it is still to pack
const allocationPacked = sql`coalesce((${new QueryBuilder()
  .select({ packed: sql`sum(${orderPackageItems.quantity})` })
  .from(orderPackageItems)
  .where(eq(orderPackageItems.allocationId, orderItemQuantAllocations.id))}), 0)`;
const allocationLeft = sql`(${orderItemQuantAllocations.quantity} - ${allocationPacked})`;
const notPackedPackedQuantity = sql<number>`${allocationPacked}`.mapWith(Number).as('packed_quantity');
export const notPackedLeftQuantity = sql<number>`${allocationLeft}`.mapWith(Number).as('left_quantity');

// The order a packer walks the store in: zone by zone, bin by bin, then as the stock was set aside
export const notPackedWalkingOrder: SQL[] = [
  sql`${zone.sortOrder} asc nulls last`,
  asc(zone.name),
  asc(locations.sortOrder),
  asc(orderItemQuantAllocations.createdAt),
  asc(orderItemQuantAllocations.id),
];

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

  // Returns one order locked for the caller's transaction
  async findByIdForUpdate(id: string): Promise<Order | undefined> {
    const rows = await this.db.select().from(orders).where(eq(orders.id, id)).for('update');
    return rows[0];
  }

  // Updates an order only while it still has the status, shipment status and hold given, saying whether it did
  async updateInState(
    id: string,
    state: Pick<Order, 'status' | 'shipmentStatus' | 'onHold'>,
    data: Partial<NewOrder>,
  ): Promise<boolean> {
    const { count } = await this.updateMany(
      and(
        eq(orders.id, id),
        eq(orders.status, state.status),
        state.shipmentStatus ? eq(orders.shipmentStatus, state.shipmentStatus) : isNull(orders.shipmentStatus),
        eq(orders.onHold, state.onHold),
      ) as SQL,
      data,
    );
    return count > 0;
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
      })
      .from(inventoryItems)
      .innerJoin(
        inventoryItemSites,
        and(eq(inventoryItemSites.inventoryItemId, inventoryItems.id), eq(inventoryItemSites.siteId, siteId)),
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
          inventoryItemName: inventoryItems.name,
          inventoryItemSku: inventoryItems.sku,
          sortOrder: offeringBom.sortOrder,
          createdAt: sql<Date>`now()`.as('created_at'),
        })
        .from(orderItems)
        .innerJoin(offeringBom, eq(offeringBom.variantId, orderItems.offeringVariantId))
        .innerJoin(inventoryItems, eq(inventoryItems.id, offeringBom.inventoryItemId))
        .where(inArray(orderItems.id, orderItemIds)),
    );
  }

  // Sets how many of one line are packed to go
  async setItemFulfilledQuantity(itemId: string, fulfilledQuantity: number): Promise<void> {
    await this.db.update(orderItems).set({ fulfilledQuantity }).where(eq(orderItems.id, itemId));
  }

  // Sets how many of one line have stock set aside for them
  async setItemAllocatedQuantity(itemId: string, allocatedQuantity: number): Promise<void> {
    await this.db.update(orderItems).set({ allocatedQuantity }).where(eq(orderItems.id, itemId));
  }

  // Marks every line packed for as many as have stock set aside
  async fulfilAllocatedItems(orderId: string): Promise<void> {
    await this.db
      .update(orderItems)
      .set({ fulfilledQuantity: orderItems.allocatedQuantity })
      .where(eq(orderItems.orderId, orderId));
  }

  // Marks every line of the order packed for none, keeping the stock set aside for it
  async unfulfilItems(orderId: string): Promise<void> {
    await this.db.update(orderItems).set({ fulfilledQuantity: 0 }).where(eq(orderItems.orderId, orderId));
  }

  // Takes every line of the order back to nothing set aside and nothing packed
  async resetItemsStock(orderId: string): Promise<void> {
    await this.db
      .update(orderItems)
      .set({ allocatedQuantity: 0, fulfilledQuantity: 0 })
      .where(eq(orderItems.orderId, orderId));
  }

  // Moves what the delivery being packed counted onto the shipped quantity of each line, leaving nothing set aside or
  // packed for the next delivery of a B2B order
  async shipFulfilledItems(orderId: string): Promise<void> {
    await this.db
      .update(orderItems)
      .set({
        shippedQuantity: sql`${orderItems.shippedQuantity} + ${orderItems.fulfilledQuantity}`,
        fulfilledQuantity: 0,
        allocatedQuantity: 0,
      })
      .where(eq(orderItems.orderId, orderId));
  }

  // Points the order's stock taken out of stock and not yet on a delivery at the delivery it left in
  async tagIssuedAllocations(orderId: string, orderDeliveryId: string): Promise<void> {
    await this.db
      .update(orderItemQuantAllocations)
      .set({ orderDeliveryId })
      .where(
        and(
          eq(orderItemQuantAllocations.orderId, orderId),
          isNull(orderItemQuantAllocations.orderDeliveryId),
          isNotNull(orderItemQuantAllocations.issuedAt),
        ),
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

  // The stock a B2B delivery took, quant by quant, with its lot, supplier and cost
  findShippedStock(orderDeliveryId: string): Promise<ShippedStockRow[]> {
    return this.db
      .select({
        orderItemId: sql<string>`${orderItemQuantAllocations.orderItemId}`,
        inventoryItemId: orderItemQuantAllocations.inventoryItemId,
        uomId: inventoryItems.uomId,
        tracking: inventoryItems.tracking,
        quantId: orderItemQuantAllocations.quantId,
        quantity: orderItemQuantAllocations.quantity,
        lotId: inventoryItemQuants.lotId,
        supplierId: inventoryItemQuants.supplierId,
        unitCost: inventoryItemQuants.unitCost,
      })
      .from(orderItemQuantAllocations)
      .innerJoin(inventoryItems, eq(inventoryItems.id, orderItemQuantAllocations.inventoryItemId))
      .innerJoin(inventoryItemQuants, eq(inventoryItemQuants.id, orderItemQuantAllocations.quantId))
      .where(
        and(
          eq(orderItemQuantAllocations.orderDeliveryId, orderDeliveryId),
          isNotNull(orderItemQuantAllocations.orderItemId),
        ),
      )
      .orderBy(asc(orderItemQuantAllocations.createdAt));
  }

  // The B2B order a site of ours keeps for a PO, if it placed one
  async findByPurchaseOrderId(purchaseOrderId: string): Promise<Order | undefined> {
    const [row] = await this.db.select().from(orders).where(eq(orders.purchaseOrderId, purchaseOrderId)).limit(1);
    return row;
  }

  // Records the stock set aside for the order from each quant
  async createQuantAllocations(data: NewOrderItemQuantAllocation[]): Promise<OrderItemQuantAllocation[]> {
    if (data.length === 0) return [];
    return this.db.insert(orderItemQuantAllocations).values(data).returning();
  }

  // The stock set aside for the order: held, or already off the shelf
  // What the order's current delivery carries: its lines' stock set aside and not yet on a delivery, with each quant's cost
  findRoundStock(orderId: string): Promise<{ quantity: number; unitCost: bigint }[]> {
    return this.db
      .select({ quantity: orderItemQuantAllocations.quantity, unitCost: inventoryItemQuants.unitCost })
      .from(orderItemQuantAllocations)
      .innerJoin(inventoryItemQuants, eq(inventoryItemQuants.id, orderItemQuantAllocations.quantId))
      .where(
        and(
          eq(orderItemQuantAllocations.orderId, orderId),
          isNull(orderItemQuantAllocations.orderDeliveryId),
          isNotNull(orderItemQuantAllocations.orderItemId),
        ),
      );
  }

  async findQuantAllocations(orderId: string): Promise<OrderItemQuantAllocation[]> {
    return this.db
      .select()
      .from(orderItemQuantAllocations)
      .where(and(eq(orderItemQuantAllocations.orderId, orderId), isNull(orderItemQuantAllocations.orderDeliveryId)));
  }

  // Stamps the order's packed allocations as taken out of stock
  async markQuantAllocationsIssued(orderId: string, issuedAt: Date): Promise<void> {
    await this.db
      .update(orderItemQuantAllocations)
      .set({ issuedAt })
      .where(
        and(
          eq(orderItemQuantAllocations.orderId, orderId),
          isNotNull(orderItemQuantAllocations.packedAt),
          isNull(orderItemQuantAllocations.issuedAt),
        ),
      );
  }

  // Marks an allocation packed to go, pointing it at the quant its stock now sits in
  async packQuantAllocation(id: string, quantId: string, packedAt: Date): Promise<void> {
    await this.db
      .update(orderItemQuantAllocations)
      .set({ quantId, packedAt })
      .where(eq(orderItemQuantAllocations.id, id));
  }

  // Takes an allocation out of its packed state, still held for the order, pointing it at the quant its stock sits in
  async unpackQuantAllocation(id: string, quantId: string): Promise<void> {
    await this.db
      .update(orderItemQuantAllocations)
      .set({ quantId, packedAt: null })
      .where(eq(orderItemQuantAllocations.id, id));
  }

  // One allocation of the order, held for the caller's transaction
  async findQuantAllocationForUpdate(orderId: string, id: string): Promise<OrderItemQuantAllocation | undefined> {
    const rows = await this.db
      .select()
      .from(orderItemQuantAllocations)
      .where(
        and(
          eq(orderItemQuantAllocations.id, id),
          eq(orderItemQuantAllocations.orderId, orderId),
          isNull(orderItemQuantAllocations.orderDeliveryId),
        ),
      )
      .for('update');
    return rows[0];
  }

  // Returns the locked stock issued for package material, latest first so giving some back returns what left last
  async findMaterialAllocationsForUpdate(materialIds: string[]): Promise<OrderItemQuantAllocation[]> {
    if (materialIds.length === 0) return [];
    return this.db
      .select()
      .from(orderItemQuantAllocations)
      .where(inArray(orderItemQuantAllocations.orderPackageInventoryItemId, materialIds))
      .orderBy(desc(orderItemQuantAllocations.createdAt), desc(orderItemQuantAllocations.id))
      .for('update');
  }

  // Points an allocation at another quant, and another unit for a serial-tracked item. The new stock has not been
  // checked, so the allocation is no longer verified
  async moveQuantAllocation(id: string, quantId: string, serialId: string | null): Promise<void> {
    await this.db
      .update(orderItemQuantAllocations)
      .set({ quantId, serialId, verifiedAt: null })
      .where(eq(orderItemQuantAllocations.id, id));
  }

  // Marks an allocation checked by whoever packs, or not checked when verifiedAt is null
  async setQuantAllocationVerified(id: string, verifiedAt: Date | null): Promise<void> {
    await this.db.update(orderItemQuantAllocations).set({ verifiedAt }).where(eq(orderItemQuantAllocations.id, id));
  }

  // Changes how much an allocation holds, when only part of it goes out with the order
  async setQuantAllocationQuantity(id: string, quantity: number): Promise<void> {
    await this.db.update(orderItemQuantAllocations).set({ quantity }).where(eq(orderItemQuantAllocations.id, id));
  }

  // Removes the allocations named, once the stock they held is free again
  async deleteQuantAllocationsByIds(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    await this.db.delete(orderItemQuantAllocations).where(inArray(orderItemQuantAllocations.id, ids));
  }

  // The order's allocations with the item, location, zone and lot of each, in the order they were set aside
  async findPickAllocations(orderId: string): Promise<PickAllocationRow[]> {
    return this.db
      .select({
        id: orderItemQuantAllocations.id,
        orderItemId: orderItemQuantAllocations.orderItemId,
        orderPackageInventoryItemId: orderItemQuantAllocations.orderPackageInventoryItemId,
        inventoryItemId: orderItemQuantAllocations.inventoryItemId,
        inventoryItemName: inventoryItems.name,
        inventoryItemSku: inventoryItems.sku,
        uomSymbol: uom.symbol,
        quantId: orderItemQuantAllocations.quantId,
        quantity: orderItemQuantAllocations.quantity,
        locationId: inventoryItemQuants.locationId,
        locationName: locations.name,
        locationPath: locations.pathBreadcrumb,
        locationSortOrder: locations.sortOrder,
        zoneName: zone.name,
        zoneSortOrder: zone.sortOrder,
        lotNumber: inventoryItemLots.lotNumber,
        expiryDate: inventoryItemLots.expiryDate,
        serialId: orderItemQuantAllocations.serialId,
        serialNumber: inventoryItemSerials.serialNumber,
        packedAt: orderItemQuantAllocations.packedAt,
        issuedAt: orderItemQuantAllocations.issuedAt,
        verifiedAt: orderItemQuantAllocations.verifiedAt,
      })
      .from(orderItemQuantAllocations)
      .innerJoin(inventoryItems, eq(orderItemQuantAllocations.inventoryItemId, inventoryItems.id))
      .leftJoin(uom, eq(inventoryItems.uomId, uom.id))
      .innerJoin(inventoryItemQuants, eq(orderItemQuantAllocations.quantId, inventoryItemQuants.id))
      .leftJoin(locations, eq(inventoryItemQuants.locationId, locations.id))
      .leftJoin(zone, eq(zone.id, sql`(${nearestZoneId})`))
      .leftJoin(inventoryItemLots, eq(inventoryItemQuants.lotId, inventoryItemLots.id))
      .leftJoin(inventoryItemSerials, eq(orderItemQuantAllocations.serialId, inventoryItemSerials.id))
      .where(and(eq(orderItemQuantAllocations.orderId, orderId), isNull(orderItemQuantAllocations.orderDeliveryId)))
      .orderBy(asc(orderItemQuantAllocations.createdAt), asc(orderItemQuantAllocations.id));
  }

  // Returns a page of the order's picks that still have units to pack — set aside for a line, not packed to go, not
  // issued, holding more than its packages took — filtered and ordered by already-built clauses; none when the order
  // is out of reach
  findNotPacked(
    orderId: string,
    options: { where?: SQL; orderBy: SQL[]; limit: number; offset: number },
  ): Promise<{ result: NotPackedRow[]; count: number }> {
    return this.findAllAndCount<NotPackedRow>({
      select: {
        allocationId: orderItemQuantAllocations.id,
        orderItemId: orderItemQuantAllocations.orderItemId,
        lineName: orderItems.name,
        inventoryItemId: orderItemQuantAllocations.inventoryItemId,
        name: inventoryItems.name,
        sku: inventoryItems.sku,
        uomSymbol: uom.symbol,
        locationName: locations.name,
        locationPath: locations.pathBreadcrumb,
        zoneName: zone.name,
        lotNumber: inventoryItemLots.lotNumber,
        serialId: orderItemQuantAllocations.serialId,
        serialNumber: inventoryItemSerials.serialNumber,
        quantity: orderItemQuantAllocations.quantity,
        packedQuantity: notPackedPackedQuantity,
        leftQuantity: notPackedLeftQuantity,
      },
      joins: [
        {
          table: orderItemQuantAllocations,
          on: and(eq(orderItemQuantAllocations.orderId, orders.id), isNull(orderItemQuantAllocations.orderDeliveryId)),
          type: 'inner',
        },
        { table: orderItems, on: eq(orderItemQuantAllocations.orderItemId, orderItems.id), type: 'inner' },
        { table: inventoryItems, on: eq(orderItemQuantAllocations.inventoryItemId, inventoryItems.id), type: 'inner' },
        { table: uom, on: eq(inventoryItems.uomId, uom.id), type: 'left' },
        {
          table: inventoryItemQuants,
          on: eq(orderItemQuantAllocations.quantId, inventoryItemQuants.id),
          type: 'inner',
        },
        { table: locations, on: eq(inventoryItemQuants.locationId, locations.id), type: 'left' },
        { table: zone, on: eq(zone.id, sql`(${nearestZoneId})`), type: 'left' },
        { table: inventoryItemLots, on: eq(inventoryItemQuants.lotId, inventoryItemLots.id), type: 'left' },
        {
          table: inventoryItemSerials,
          on: eq(orderItemQuantAllocations.serialId, inventoryItemSerials.id),
          type: 'left',
        },
      ],
      where: and(
        eq(orders.id, orderId),
        isNull(orderItemQuantAllocations.packedAt),
        isNull(orderItemQuantAllocations.issuedAt),
        gt(allocationLeft, 0),
        options.where,
      ),
      orderBy: options.orderBy,
      limit: options.limit,
      offset: options.offset,
    });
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

  // The order's columns with its package count, the units on its lines, and its packages' weight once all are sealed
  private tableSelection() {
    return {
      ...getColumns(orders),
      packageCount: this.db.$count(orderPackages, eq(orderPackages.orderId, orders.id)),
      itemQuantity: sql<number>`coalesce((${new QueryBuilder()
        .select({ quantity: sql`sum(${orderItems.quantity})` })
        .from(orderItems)
        .where(eq(orderItems.orderId, orders.id))}), 0)`.mapWith(Number),
      packedWeightGrams: sql<number | null>`(${new QueryBuilder()
        .select({
          weight: sql`case when count(*) > 0 and count(*) = count(${orderPackages.sealedAt}) then sum(${orderPackages.weightGrams}) end`,
        })
        .from(orderPackages)
        .where(eq(orderPackages.orderId, orders.id))})`.mapWith((value) => (value === null ? null : Number(value))),
    };
  }

  // The order's columns with the stock set aside for it, its packages and the sum of its recorded payments
  private stateSelection() {
    return {
      ...getColumns(orders),
      // Of the delivery being packed: what earlier deliveries of a B2B order took is theirs
      allocationCount: this.db.$count(
        orderItemQuantAllocations,
        and(eq(orderItemQuantAllocations.orderId, orders.id), isNull(orderItemQuantAllocations.orderDeliveryId)),
      ),
      packageCount: this.db.$count(
        orderPackages,
        and(eq(orderPackages.orderId, orders.id), isNull(orderPackages.orderDeliveryId)),
      ),
      paidAmount: sql<bigint>`coalesce((${new QueryBuilder()
        .select({ paid: sql`sum(${orderManualPayments.amount})` })
        .from(orderManualPayments)
        .where(eq(orderManualPayments.orderId, orders.id))}), 0)`.mapWith((value) => BigInt(value)),
    };
  }
}
