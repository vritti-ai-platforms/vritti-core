import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq, inArray, isNotNull, isNull } from '@vritti/api-sdk/drizzle-orm';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import {
  inventoryItemLots,
  inventoryItemQuants,
  inventoryItemSerials,
  inventoryItems,
  locations,
  type NewOrderItem,
  type NewOrderItemQuantAllocation,
  type OrderItem,
  type OrderItemQuantAllocation,
  offerings,
  offeringVariants,
  orderItemQuantAllocations,
  orderItems,
  orderNumberSeq,
  orders,
  uom,
  type VariantFacet,
} from '@/db/schema';

// One allocation of an order as the packer reads it: what to pick, how much, and where it is stored
export interface PickAllocationRow {
  id: string;
  // Empty for packaging material, which belongs to the order as a whole
  orderItemId: string | null;
  inventoryItemId: string;
  inventoryItemName: string;
  inventoryItemSku: string | null;
  uomSymbol: string | null;
  quantId: string;
  quantity: number;
  locationName: string | null;
  locationPath: string | null;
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
};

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

  // Returns all line items for an order
  async findItemsByOrderId(orderId: string): Promise<OrderItem[]> {
    return this.db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  }

  // Creates multiple order line items
  async createItems(data: NewOrderItem[]): Promise<OrderItem[]> {
    if (data.length === 0) return [];
    return this.db.insert(orderItems).values(data).returning() as Promise<OrderItem[]>;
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

  // Takes every line of the order back to nothing set aside and nothing packed
  async resetItemsStock(orderId: string): Promise<void> {
    await this.db
      .update(orderItems)
      .set({ allocatedQuantity: 0, fulfilledQuantity: 0 })
      .where(eq(orderItems.orderId, orderId));
  }

  // Records the stock set aside for the order from each quant
  async createQuantAllocations(data: NewOrderItemQuantAllocation[]): Promise<void> {
    if (data.length === 0) return;
    await this.db.insert(orderItemQuantAllocations).values(data);
  }

  // The stock set aside for the order: held, or already off the shelf
  async findQuantAllocations(orderId: string): Promise<OrderItemQuantAllocation[]> {
    return this.db.select().from(orderItemQuantAllocations).where(eq(orderItemQuantAllocations.orderId, orderId));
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

  // One allocation of the order, held for the caller's transaction
  async findQuantAllocationForUpdate(orderId: string, id: string): Promise<OrderItemQuantAllocation | undefined> {
    const rows = await this.db
      .select()
      .from(orderItemQuantAllocations)
      .where(and(eq(orderItemQuantAllocations.id, id), eq(orderItemQuantAllocations.orderId, orderId)))
      .for('update');
    return rows[0];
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

  async deleteQuantAllocations(orderId: string): Promise<void> {
    await this.db.delete(orderItemQuantAllocations).where(eq(orderItemQuantAllocations.orderId, orderId));
  }

  // The order's allocations with the item, location and lot of each, in the order they were set aside
  async findPickAllocations(orderId: string): Promise<PickAllocationRow[]> {
    return this.db
      .select({
        id: orderItemQuantAllocations.id,
        orderItemId: orderItemQuantAllocations.orderItemId,
        inventoryItemId: orderItemQuantAllocations.inventoryItemId,
        inventoryItemName: inventoryItems.name,
        inventoryItemSku: inventoryItems.sku,
        uomSymbol: uom.symbol,
        quantId: orderItemQuantAllocations.quantId,
        quantity: orderItemQuantAllocations.quantity,
        locationName: locations.name,
        locationPath: locations.pathBreadcrumb,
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
      .leftJoin(inventoryItemLots, eq(inventoryItemQuants.lotId, inventoryItemLots.id))
      .leftJoin(inventoryItemSerials, eq(orderItemQuantAllocations.serialId, inventoryItemSerials.id))
      .where(eq(orderItemQuantAllocations.orderId, orderId))
      .orderBy(asc(orderItemQuantAllocations.createdAt), asc(orderItemQuantAllocations.id));
  }

  // Generates a sequential order number (RLS scopes the count to current site)
  async generateOrderNumber(): Promise<string> {
    const nextNumber = await this.nextSequenceValue();
    return `ORD-${String(nextNumber).padStart(5, '0')}`;
  }

  // Looks up variant details with offering info for denormalization during order creation
  async findVariantWithOffering(variantId: string): Promise<
    | {
        offeringId: string;
        offeringName: string;
        dimensions: VariantFacet[];
      }
    | undefined
  > {
    const [row] = await this.db
      .select({
        offeringId: offerings.id,
        offeringName: offerings.name,
        dimensions: offeringVariants.dimensions,
      })
      .from(offeringVariants)
      .innerJoin(offerings, eq(offeringVariants.offeringId, offerings.id))
      .where(eq(offeringVariants.id, variantId));
    return row;
  }

  // Counts the rows each of an order's tabs lists from the order itself: its items
  private counts() {
    return {
      itemCount: this.db.$count(orderItems, eq(orderItems.orderId, orders.id)),
    };
  }
}
