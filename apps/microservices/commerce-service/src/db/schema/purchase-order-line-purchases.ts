import { and, eq, exists, inArray, type SQL, type SQLWrapper, sql } from '@vritti/api-sdk/drizzle-orm';
import { QueryBuilder } from '@vritti/api-sdk/drizzle-pg-core';
import { purchaseItemAllocations } from './purchase-item-allocations';
import { purchaseItems } from './purchase-items';
import { purchaseOrderScheduleLines } from './purchase-order-schedule-lines';
import { purchases } from './purchases';

export interface PurchaseRef {
  id: string;
  purchaseNumber: string;
}

// The schedule lines on the PO lines a subquery of line ids yields that an allocation of a purchase item put there
const allocationScheduleLines = (orderLineIds: SQLWrapper, condition?: SQL) =>
  new QueryBuilder()
    .select({ id: purchaseOrderScheduleLines.id })
    .from(purchaseOrderScheduleLines)
    .innerJoin(
      purchaseItemAllocations,
      eq(purchaseItemAllocations.id, purchaseOrderScheduleLines.purchaseItemAllocationId),
    )
    .innerJoin(purchaseItems, eq(purchaseItems.id, purchaseItemAllocations.purchaseItemId))
    .where(and(inArray(purchaseOrderScheduleLines.purchaseOrderItemId, orderLineIds), condition));

// The purchases a document belongs to through its PO lines: a purchase whose allocation is scheduled on one of the
// lines a correlated subquery of PO line ids yields
export const orderLinePurchases = {
  // The purchases as a distinct [{ id, purchaseNumber }], empty when the lines serve none
  refs: (orderLineIds: SQLWrapper) =>
    sql<PurchaseRef[]>`coalesce((${new QueryBuilder()
      .select({
        refs: sql`jsonb_agg(distinct jsonb_build_object('id', ${purchases.id}, 'purchaseNumber', ${purchases.purchaseNumber}))`,
      })
      .from(purchaseOrderScheduleLines)
      .innerJoin(
        purchaseItemAllocations,
        eq(purchaseItemAllocations.id, purchaseOrderScheduleLines.purchaseItemAllocationId),
      )
      .innerJoin(purchaseItems, eq(purchaseItems.id, purchaseItemAllocations.purchaseItemId))
      .innerJoin(purchases, eq(purchases.id, purchaseItems.purchaseId))
      .where(inArray(purchaseOrderScheduleLines.purchaseOrderItemId, orderLineIds))}), '[]'::jsonb)`,
  // The ids of the purchases, empty when the lines serve none
  ids: (orderLineIds: SQLWrapper) =>
    sql<string[]>`coalesce((${new QueryBuilder()
      .select({ ids: sql`array_agg(distinct ${purchaseItems.purchaseId})` })
      .from(purchaseOrderScheduleLines)
      .innerJoin(
        purchaseItemAllocations,
        eq(purchaseItemAllocations.id, purchaseOrderScheduleLines.purchaseItemAllocationId),
      )
      .innerJoin(purchaseItems, eq(purchaseItems.id, purchaseItemAllocations.purchaseItemId))
      .where(inArray(purchaseOrderScheduleLines.purchaseOrderItemId, orderLineIds))}), '{}')`,
  // Whether the lines serve the purchase
  include: (orderLineIds: SQLWrapper, purchaseId: string): SQL =>
    exists(allocationScheduleLines(orderLineIds, eq(purchaseItems.purchaseId, purchaseId))),
  // Whether the lines serve any purchase
  any: (orderLineIds: SQLWrapper): SQL => exists(allocationScheduleLines(orderLineIds)),
};
