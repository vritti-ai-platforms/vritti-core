import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, desc, eq, gt, inArray, isNotNull, isNull, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { alias, QueryBuilder, unionAll } from '@vritti/api-sdk/drizzle-pg-core';
import {
  type DeliveryAllocation,
  deliveryAllocations,
  deliveryPackageItems,
  type InventoryTracking,
  inventoryItemLots,
  inventoryItemQuants,
  inventoryItemSerials,
  inventoryItems,
  LocationRoleValues,
  locations,
  type NewDeliveryAllocation,
  type OutboundDelivery,
  type OutboundDeliveryItem,
  orderItemComponents,
  outboundDeliveries,
  outboundDeliveryItems,
  uom,
} from '@/db/schema';

// What one unit of a delivery line is made of: a shop line's bill of materials as copied onto its order line, or for a
// line of a PO the item itself, one stock unit per unit
export interface DeliveryItemComponent {
  deliveryItemId: string;
  inventoryItemId: string;
  inventoryItemName: string;
  inventoryItemSku: string;
  uomId: string;
  quantity: number;
}

// One allocation of a delivery as the packer reads it: what to pick, how much, and where it is stored
export interface PickAllocationRow {
  id: string;
  outboundDeliveryItemId: string | null;
  deliveryPackageMaterialId: string | null;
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

// Stock a delivery took: the quant it left, how much, and what moves with it to the other site
export interface ShippedStockRow {
  deliveryItemId: string;
  inventoryItemId: string;
  uomId: string;
  tracking: InventoryTracking;
  quantId: string;
  quantity: number;
  lotId: string | null;
  supplierId: string | null;
  unitCost: bigint;
}

// One pick of a delivery that still has units to pack, as the Not packed table lists it
export interface NotPackedRow {
  allocationId: string;
  deliveryItemId: string;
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
  .select({ packed: sql`sum(${deliveryPackageItems.quantity})` })
  .from(deliveryPackageItems)
  .where(eq(deliveryPackageItems.deliveryAllocationId, deliveryAllocations.id))}), 0)`;
const allocationLeft = sql`(${deliveryAllocations.quantity} - ${allocationPacked})`;
const notPackedPackedQuantity = sql<number>`${allocationPacked}`.mapWith(Number).as('packed_quantity');
export const notPackedLeftQuantity = sql<number>`${allocationLeft}`.mapWith(Number).as('left_quantity');

// The order a packer walks the store in: zone by zone, bin by bin, then as the stock was set aside
export const notPackedWalkingOrder: SQL[] = [
  sql`${zone.sortOrder} asc nulls last`,
  asc(zone.name),
  asc(locations.sortOrder),
  asc(deliveryAllocations.createdAt),
  asc(deliveryAllocations.id),
];

@Injectable()
export class DeliveryAllocationsDomainRepository extends PrimaryBaseRepository<typeof deliveryAllocations> {
  constructor(database: PrimaryDatabaseService) {
    super(database, deliveryAllocations);
  }

  // Records the stock set aside for the delivery from each quant
  async createAllocations(data: NewDeliveryAllocation[]): Promise<DeliveryAllocation[]> {
    if (data.length === 0) return [];
    return this.db.insert(deliveryAllocations).values(data).returning();
  }

  // Sets how many of one line are packed to go
  async setItemFulfilledQuantity(itemId: string, fulfilledQuantity: number): Promise<void> {
    await this.db.update(outboundDeliveryItems).set({ fulfilledQuantity }).where(eq(outboundDeliveryItems.id, itemId));
  }

  // Sets how many of one line have stock set aside for them
  async setItemAllocatedQuantity(itemId: string, allocatedQuantity: number): Promise<void> {
    await this.db.update(outboundDeliveryItems).set({ allocatedQuantity }).where(eq(outboundDeliveryItems.id, itemId));
  }

  // Marks every line packed for as many as have stock set aside
  async fulfilAllocatedItems(deliveryId: string): Promise<void> {
    await this.db
      .update(outboundDeliveryItems)
      .set({ fulfilledQuantity: outboundDeliveryItems.allocatedQuantity })
      .where(eq(outboundDeliveryItems.outboundDeliveryId, deliveryId));
  }

  // Marks every line of the delivery packed for none, keeping the stock set aside for it
  async unfulfilItems(deliveryId: string): Promise<void> {
    await this.db
      .update(outboundDeliveryItems)
      .set({ fulfilledQuantity: 0 })
      .where(eq(outboundDeliveryItems.outboundDeliveryId, deliveryId));
  }

  // Takes every line of the delivery back to nothing set aside and nothing packed
  async resetItemsStock(deliveryId: string): Promise<void> {
    await this.db
      .update(outboundDeliveryItems)
      .set({ allocatedQuantity: 0, fulfilledQuantity: 0 })
      .where(eq(outboundDeliveryItems.outboundDeliveryId, deliveryId));
  }

  // Stamps the delivery's packed allocations as taken out of stock
  async markIssued(deliveryId: string, issuedAt: Date): Promise<void> {
    await this.db
      .update(deliveryAllocations)
      .set({ issuedAt })
      .where(
        and(
          eq(deliveryAllocations.outboundDeliveryId, deliveryId),
          isNotNull(deliveryAllocations.packedAt),
          isNull(deliveryAllocations.issuedAt),
        ),
      );
  }

  // Marks an allocation packed to go, pointing it at the quant its stock now sits in
  async pack(id: string, quantId: string, packedAt: Date): Promise<void> {
    await this.db.update(deliveryAllocations).set({ quantId, packedAt }).where(eq(deliveryAllocations.id, id));
  }

  // Takes an allocation out of its packed state, still held for the delivery, pointing it at the quant its stock sits in
  async unpack(id: string, quantId: string): Promise<void> {
    await this.db.update(deliveryAllocations).set({ quantId, packedAt: null }).where(eq(deliveryAllocations.id, id));
  }

  // Points an allocation at another quant, and another unit for a serial-tracked item. The new stock has not been
  // checked, so the allocation is no longer verified
  async move(id: string, quantId: string, serialId: string | null): Promise<void> {
    await this.db
      .update(deliveryAllocations)
      .set({ quantId, serialId, verifiedAt: null })
      .where(eq(deliveryAllocations.id, id));
  }

  // Marks an allocation checked by whoever packs, or not checked when verifiedAt is null
  async setVerified(id: string, verifiedAt: Date | null): Promise<void> {
    await this.db.update(deliveryAllocations).set({ verifiedAt }).where(eq(deliveryAllocations.id, id));
  }

  // Changes how much an allocation holds, when only part of it goes out with the delivery
  async setQuantity(id: string, quantity: number): Promise<void> {
    await this.db.update(deliveryAllocations).set({ quantity }).where(eq(deliveryAllocations.id, id));
  }

  // The delivery's row, none when out of reach
  async findDelivery(deliveryId: string): Promise<OutboundDelivery | undefined> {
    const [row] = await this.db.select().from(outboundDeliveries).where(eq(outboundDeliveries.id, deliveryId)).limit(1);
    return row;
  }

  // Returns every line of a delivery
  findItems(deliveryId: string): Promise<OutboundDeliveryItem[]> {
    return this.db
      .select()
      .from(outboundDeliveryItems)
      .where(eq(outboundDeliveryItems.outboundDeliveryId, deliveryId))
      .orderBy(asc(outboundDeliveryItems.createdAt), asc(outboundDeliveryItems.id));
  }

  // What every line of a delivery is made of: a shop line's components as copied onto its order line, a PO line's item
  findItemComponents(deliveryId: string): Promise<DeliveryItemComponent[]> {
    const fromOrders = new QueryBuilder()
      .select({
        deliveryItemId: sql<string>`${outboundDeliveryItems.id}`.as('delivery_item_id'),
        inventoryItemId: sql<string>`${orderItemComponents.inventoryItemId}`.as('inventory_item_id'),
        inventoryItemName: sql<string>`${orderItemComponents.inventoryItemName}`.as('inventory_item_name'),
        inventoryItemSku: sql<string>`${orderItemComponents.inventoryItemSku}`.as('inventory_item_sku'),
        uomId: sql<string>`${orderItemComponents.uomId}`.as('uom_id'),
        quantity: sql<number>`${orderItemComponents.quantity}`.as('quantity'),
      })
      .from(outboundDeliveryItems)
      .innerJoin(orderItemComponents, eq(orderItemComponents.orderItemId, outboundDeliveryItems.orderItemId))
      .where(eq(outboundDeliveryItems.outboundDeliveryId, deliveryId));
    const fromPurchaseOrders = new QueryBuilder()
      .select({
        deliveryItemId: sql<string>`${outboundDeliveryItems.id}`.as('delivery_item_id'),
        inventoryItemId: sql<string>`${inventoryItems.id}`.as('inventory_item_id'),
        inventoryItemName: sql<string>`${inventoryItems.name}`.as('inventory_item_name'),
        inventoryItemSku: sql<string>`${inventoryItems.sku}`.as('inventory_item_sku'),
        uomId: sql<string>`${inventoryItems.uomId}`.as('uom_id'),
        quantity: sql<number>`1`.as('quantity'),
      })
      .from(outboundDeliveryItems)
      .innerJoin(inventoryItems, eq(inventoryItems.id, outboundDeliveryItems.inventoryItemId))
      .where(eq(outboundDeliveryItems.outboundDeliveryId, deliveryId));
    const components = unionAll(fromOrders, fromPurchaseOrders).as('delivery_item_components');
    return this.db
      .select({
        deliveryItemId: components.deliveryItemId,
        inventoryItemId: components.inventoryItemId,
        inventoryItemName: components.inventoryItemName,
        inventoryItemSku: components.inventoryItemSku,
        uomId: components.uomId,
        quantity: sql<number>`${components.quantity}`.mapWith(Number),
      })
      .from(components);
  }

  // The delivery's allocations: held, packed or already off the shelf
  findAllocations(deliveryId: string): Promise<DeliveryAllocation[]> {
    return this.db.select().from(deliveryAllocations).where(eq(deliveryAllocations.outboundDeliveryId, deliveryId));
  }

  // One allocation of the delivery, held for the caller's transaction
  async findForUpdate(deliveryId: string, id: string): Promise<DeliveryAllocation | undefined> {
    const rows = await this.db
      .select()
      .from(deliveryAllocations)
      .where(and(eq(deliveryAllocations.id, id), eq(deliveryAllocations.outboundDeliveryId, deliveryId)))
      .for('update');
    return rows[0];
  }

  // Returns the locked stock issued for package material, latest first so giving some back returns what left last
  async findMaterialAllocationsForUpdate(materialIds: string[]): Promise<DeliveryAllocation[]> {
    if (materialIds.length === 0) return [];
    return this.db
      .select()
      .from(deliveryAllocations)
      .where(inArray(deliveryAllocations.deliveryPackageMaterialId, materialIds))
      .orderBy(desc(deliveryAllocations.createdAt), desc(deliveryAllocations.id))
      .for('update');
  }

  // What the delivery carries, quant by quant, with the line it is for and each quant's cost
  findStockValue(
    deliveryId: string,
  ): Promise<{ deliveryItemId: string; inventoryItemId: string; quantity: number; unitCost: bigint }[]> {
    return this.db
      .select({
        deliveryItemId: sql<string>`${deliveryAllocations.outboundDeliveryItemId}`,
        inventoryItemId: deliveryAllocations.inventoryItemId,
        quantity: deliveryAllocations.quantity,
        unitCost: inventoryItemQuants.unitCost,
      })
      .from(deliveryAllocations)
      .innerJoin(inventoryItemQuants, eq(inventoryItemQuants.id, deliveryAllocations.quantId))
      .where(
        and(
          eq(deliveryAllocations.outboundDeliveryId, deliveryId),
          isNotNull(deliveryAllocations.outboundDeliveryItemId),
        ),
      );
  }

  // The stock a delivery took, quant by quant, with its lot, supplier and cost
  findShippedStock(deliveryId: string): Promise<ShippedStockRow[]> {
    return this.db
      .select({
        deliveryItemId: sql<string>`${deliveryAllocations.outboundDeliveryItemId}`,
        inventoryItemId: deliveryAllocations.inventoryItemId,
        uomId: inventoryItems.uomId,
        tracking: inventoryItems.tracking,
        quantId: deliveryAllocations.quantId,
        quantity: deliveryAllocations.quantity,
        lotId: inventoryItemQuants.lotId,
        supplierId: inventoryItemQuants.supplierId,
        unitCost: inventoryItemQuants.unitCost,
      })
      .from(deliveryAllocations)
      .innerJoin(inventoryItems, eq(inventoryItems.id, deliveryAllocations.inventoryItemId))
      .innerJoin(inventoryItemQuants, eq(inventoryItemQuants.id, deliveryAllocations.quantId))
      .where(
        and(
          eq(deliveryAllocations.outboundDeliveryId, deliveryId),
          isNotNull(deliveryAllocations.outboundDeliveryItemId),
          isNotNull(deliveryAllocations.issuedAt),
        ),
      )
      .orderBy(asc(deliveryAllocations.createdAt));
  }

  // The delivery's allocations with the item, location, zone and lot of each, in the order they were set aside
  findPickAllocations(deliveryId: string): Promise<PickAllocationRow[]> {
    return this.db
      .select({
        id: deliveryAllocations.id,
        outboundDeliveryItemId: deliveryAllocations.outboundDeliveryItemId,
        deliveryPackageMaterialId: deliveryAllocations.deliveryPackageMaterialId,
        inventoryItemId: deliveryAllocations.inventoryItemId,
        inventoryItemName: inventoryItems.name,
        inventoryItemSku: inventoryItems.sku,
        uomSymbol: uom.symbol,
        quantId: deliveryAllocations.quantId,
        quantity: deliveryAllocations.quantity,
        locationId: inventoryItemQuants.locationId,
        locationName: locations.name,
        locationPath: locations.pathBreadcrumb,
        locationSortOrder: locations.sortOrder,
        zoneName: zone.name,
        zoneSortOrder: zone.sortOrder,
        lotNumber: inventoryItemLots.lotNumber,
        expiryDate: inventoryItemLots.expiryDate,
        serialId: deliveryAllocations.serialId,
        serialNumber: inventoryItemSerials.serialNumber,
        packedAt: deliveryAllocations.packedAt,
        issuedAt: deliveryAllocations.issuedAt,
        verifiedAt: deliveryAllocations.verifiedAt,
      })
      .from(deliveryAllocations)
      .innerJoin(inventoryItems, eq(deliveryAllocations.inventoryItemId, inventoryItems.id))
      .leftJoin(uom, eq(inventoryItems.uomId, uom.id))
      .innerJoin(inventoryItemQuants, eq(deliveryAllocations.quantId, inventoryItemQuants.id))
      .leftJoin(locations, eq(inventoryItemQuants.locationId, locations.id))
      .leftJoin(zone, eq(zone.id, sql`(${nearestZoneId})`))
      .leftJoin(inventoryItemLots, eq(inventoryItemQuants.lotId, inventoryItemLots.id))
      .leftJoin(inventoryItemSerials, eq(deliveryAllocations.serialId, inventoryItemSerials.id))
      .where(eq(deliveryAllocations.outboundDeliveryId, deliveryId))
      .orderBy(asc(deliveryAllocations.createdAt), asc(deliveryAllocations.id));
  }

  // Returns a page of the delivery's picks that still have units to pack — set aside for a line, not packed to go, not
  // issued, holding more than its packages took — filtered and ordered by already-built clauses
  findNotPacked(
    deliveryId: string,
    options: { where?: SQL; orderBy: SQL[]; limit: number; offset: number },
  ): Promise<{ result: NotPackedRow[]; count: number }> {
    return this.findAllAndCount<NotPackedRow>({
      select: {
        allocationId: deliveryAllocations.id,
        deliveryItemId: sql<string>`${deliveryAllocations.outboundDeliveryItemId}`,
        lineName: outboundDeliveryItems.name,
        inventoryItemId: deliveryAllocations.inventoryItemId,
        name: inventoryItems.name,
        sku: inventoryItems.sku,
        uomSymbol: uom.symbol,
        locationName: locations.name,
        locationPath: locations.pathBreadcrumb,
        zoneName: zone.name,
        lotNumber: inventoryItemLots.lotNumber,
        serialId: deliveryAllocations.serialId,
        serialNumber: inventoryItemSerials.serialNumber,
        quantity: deliveryAllocations.quantity,
        packedQuantity: notPackedPackedQuantity,
        leftQuantity: notPackedLeftQuantity,
      },
      joins: [
        {
          table: outboundDeliveryItems,
          on: eq(deliveryAllocations.outboundDeliveryItemId, outboundDeliveryItems.id),
          type: 'inner',
        },
        { table: inventoryItems, on: eq(deliveryAllocations.inventoryItemId, inventoryItems.id), type: 'inner' },
        { table: uom, on: eq(inventoryItems.uomId, uom.id), type: 'left' },
        { table: inventoryItemQuants, on: eq(deliveryAllocations.quantId, inventoryItemQuants.id), type: 'inner' },
        { table: locations, on: eq(inventoryItemQuants.locationId, locations.id), type: 'left' },
        { table: zone, on: eq(zone.id, sql`(${nearestZoneId})`), type: 'left' },
        { table: inventoryItemLots, on: eq(inventoryItemQuants.lotId, inventoryItemLots.id), type: 'left' },
        { table: inventoryItemSerials, on: eq(deliveryAllocations.serialId, inventoryItemSerials.id), type: 'left' },
      ],
      where: and(
        eq(deliveryAllocations.outboundDeliveryId, deliveryId),
        isNull(deliveryAllocations.packedAt),
        isNull(deliveryAllocations.issuedAt),
        gt(allocationLeft, 0),
        options.where,
      ),
      orderBy: options.orderBy,
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Removes the allocations named, once the stock they held is free again
  async deleteByIds(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    await this.db.delete(deliveryAllocations).where(inArray(deliveryAllocations.id, ids));
  }
}
