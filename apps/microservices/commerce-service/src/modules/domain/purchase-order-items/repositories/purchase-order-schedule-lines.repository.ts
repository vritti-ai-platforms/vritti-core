import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq, getColumns, inArray, isNotNull, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type NewPurchaseOrderScheduleLine,
  type PurchaseOrderScheduleLine,
  type PurchaseOrderStatus,
  purchaseItemAllocations,
  purchaseItems,
  purchaseOrderItems,
  purchaseOrderScheduleLines,
  purchaseOrders,
  purchases,
} from '@/db/schema';

export type OrderedScheduleLine = PurchaseOrderScheduleLine & {
  purchaseOrderId: string;
  poNumber: string;
  poStatus: PurchaseOrderStatus;
  lineReceivedPrimaryQty: number;
};

export type PurchaseScheduleLineRow = PurchaseOrderScheduleLine & {
  purchaseId: string | null;
  purchaseNumber: string | null;
  neededBy: string | null;
};

@Injectable()
export class PurchaseOrderScheduleLinesDomainRepository extends PrimaryBaseRepository<
  typeof purchaseOrderScheduleLines
> {
  constructor(database: PrimaryDatabaseService) {
    super(database, purchaseOrderScheduleLines);
  }

  // Inserts many schedule lines in one statement
  async createMany(rows: NewPurchaseOrderScheduleLine[]): Promise<PurchaseOrderScheduleLine[]> {
    if (rows.length === 0) return [];
    return this.db.insert(purchaseOrderScheduleLines).values(rows).returning();
  }

  // Adds a primary quantity to a schedule line's cancelled quantity in one statement
  async addToCancelled(id: string, primaryQty: number): Promise<void> {
    await this.db
      .update(purchaseOrderScheduleLines)
      .set({ cancelledPrimaryQty: sql`${purchaseOrderScheduleLines.cancelledPrimaryQty} + ${primaryQty}` })
      .where(eq(purchaseOrderScheduleLines.id, id));
  }

  // Returns the schedule lines of the given PO lines, earliest delivery date first
  findByLineIds(purchaseOrderItemIds: string[]): Promise<PurchaseOrderScheduleLine[]> {
    if (purchaseOrderItemIds.length === 0) return Promise.resolve([]);
    return this.db
      .select()
      .from(purchaseOrderScheduleLines)
      .where(inArray(purchaseOrderScheduleLines.purchaseOrderItemId, purchaseOrderItemIds))
      .orderBy(asc(purchaseOrderScheduleLines.deliveryDate), asc(purchaseOrderScheduleLines.id));
  }

  // Returns the schedule lines of the given allocations, earliest delivery date first
  findByAllocationIds(allocationIds: string[]): Promise<PurchaseOrderScheduleLine[]> {
    if (allocationIds.length === 0) return Promise.resolve([]);
    return this.db
      .select()
      .from(purchaseOrderScheduleLines)
      .where(inArray(purchaseOrderScheduleLines.purchaseItemAllocationId, allocationIds))
      .orderBy(asc(purchaseOrderScheduleLines.deliveryDate), asc(purchaseOrderScheduleLines.id));
  }

  // Returns each distinct purchase whose allocations are scheduled on the given PO lines
  async findPurchaseIds(purchaseOrderItemIds: string[]): Promise<string[]> {
    if (purchaseOrderItemIds.length === 0) return [];
    const rows = await this.db
      .selectDistinct({ purchaseId: purchaseItems.purchaseId })
      .from(purchaseOrderScheduleLines)
      .innerJoin(
        purchaseItemAllocations,
        eq(purchaseItemAllocations.id, purchaseOrderScheduleLines.purchaseItemAllocationId),
      )
      .innerJoin(purchaseItems, eq(purchaseItems.id, purchaseItemAllocations.purchaseItemId))
      .where(inArray(purchaseOrderScheduleLines.purchaseOrderItemId, purchaseOrderItemIds))
      .orderBy(asc(purchaseItems.purchaseId));
    return rows.map((row) => row.purchaseId);
  }

  // Returns the schedule lines of a purchase's allocations, or of the given ones, with their PO, its status and what
  // their line received, earliest delivery date first
  findOrdered(filter: { purchaseId?: string; ids?: string[] }): Promise<OrderedScheduleLine[]> {
    if (filter.ids?.length === 0) return Promise.resolve([]);
    return this.db
      .select({
        ...getColumns(purchaseOrderScheduleLines),
        purchaseOrderId: purchaseOrders.id,
        poNumber: purchaseOrders.poNumber,
        poStatus: purchaseOrders.status,
        lineReceivedPrimaryQty: purchaseOrderItems.receivedPrimaryQty,
      })
      .from(purchaseOrderScheduleLines)
      .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.id, purchaseOrderScheduleLines.purchaseOrderItemId))
      .innerJoin(purchaseOrders, eq(purchaseOrders.id, purchaseOrderItems.purchaseOrderId))
      .leftJoin(
        purchaseItemAllocations,
        eq(purchaseItemAllocations.id, purchaseOrderScheduleLines.purchaseItemAllocationId),
      )
      .leftJoin(purchaseItems, eq(purchaseItems.id, purchaseItemAllocations.purchaseItemId))
      .where(
        and(
          filter.purchaseId ? eq(purchaseItems.purchaseId, filter.purchaseId) : undefined,
          filter.ids ? inArray(purchaseOrderScheduleLines.id, filter.ids) : undefined,
        ),
      )
      .orderBy(asc(purchaseOrderScheduleLines.deliveryDate), asc(purchaseOrderScheduleLines.id));
  }

  // Returns the schedule lines of a PO's line with the purchase each orders for and its item's needed-by date, earliest
  // delivery date first
  findForLine(purchaseOrderId: string, purchaseOrderItemId: string): Promise<PurchaseScheduleLineRow[]> {
    return this.db
      .select({
        ...getColumns(purchaseOrderScheduleLines),
        purchaseId: purchases.id,
        purchaseNumber: purchases.purchaseNumber,
        neededBy: purchaseItems.neededBy,
      })
      .from(purchaseOrderScheduleLines)
      .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.id, purchaseOrderScheduleLines.purchaseOrderItemId))
      .leftJoin(
        purchaseItemAllocations,
        eq(purchaseItemAllocations.id, purchaseOrderScheduleLines.purchaseItemAllocationId),
      )
      .leftJoin(purchaseItems, eq(purchaseItems.id, purchaseItemAllocations.purchaseItemId))
      .leftJoin(purchases, eq(purchases.id, purchaseItems.purchaseId))
      .where(
        and(
          eq(purchaseOrderItems.purchaseOrderId, purchaseOrderId),
          eq(purchaseOrderScheduleLines.purchaseOrderItemId, purchaseOrderItemId),
        ),
      )
      .orderBy(asc(purchaseOrderScheduleLines.deliveryDate), asc(purchaseOrderScheduleLines.id));
  }

  // Whether any line of the PO orders an allocation of a purchase
  async hasAllocationLines(purchaseOrderId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: purchaseOrderScheduleLines.id })
      .from(purchaseOrderScheduleLines)
      .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.id, purchaseOrderScheduleLines.purchaseOrderItemId))
      .where(
        and(
          eq(purchaseOrderItems.purchaseOrderId, purchaseOrderId),
          isNotNull(purchaseOrderScheduleLines.purchaseItemAllocationId),
        ),
      )
      .limit(1);
    return row !== undefined;
  }

  // Deletes the given schedule lines of a PO's lines, returning the ones it deleted
  async deleteOnPurchaseOrder(purchaseOrderId: string, ids: string[]): Promise<PurchaseOrderScheduleLine[]> {
    if (ids.length === 0) return [];
    const linesOfOrder = this.db
      .select({ id: purchaseOrderItems.id })
      .from(purchaseOrderItems)
      .where(eq(purchaseOrderItems.purchaseOrderId, purchaseOrderId));
    return this.db
      .delete(purchaseOrderScheduleLines)
      .where(
        and(
          inArray(purchaseOrderScheduleLines.id, ids),
          inArray(purchaseOrderScheduleLines.purchaseOrderItemId, linesOfOrder),
        ),
      )
      .returning();
  }
}
