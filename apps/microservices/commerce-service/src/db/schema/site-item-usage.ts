import { and, eq, inArray, notInArray, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { type AnyPgColumn, QueryBuilder } from '@vritti/api-sdk/drizzle-pg-core';
import {
  GoodsReceiptStatusValues,
  PurchaseStatusValues,
  StockAdjustmentStatusValues,
  StockTransferStatusValues,
} from './enums';
import { goodsReceiptItems } from './goods-receipt-items';
import { goodsReceipts } from './goods-receipts';
import { inventoryItemQuants } from './inventory-item-quants';
import { purchaseItems } from './purchase-items';
import {
  CLOSED_PURCHASE_ORDER_STATUSES,
  purchaseOrderItemOpenQty,
  purchaseOrderItems,
  purchaseOrders,
} from './purchase-orders';
import { purchases } from './purchases';
import { stockAdjustments } from './stock-adjustments';
import { stockTransfers } from './stock-transfers';

// What still holds an item at a site, read for the given item and site: the stock on hand there, the open purchases
// buying it for the site, the POs with quantity of it still to come there, the draft stock adjustments and goods
// receipts naming it, and the stock transfers of it still on their way in
export function siteItemUsageSql(inventoryItemId: AnyPgColumn, siteId: AnyPgColumn) {
  const qb = new QueryBuilder();
  return {
    onHand: sql<number>`coalesce((${qb
      .select({ total: sql`sum(${inventoryItemQuants.quantity})` })
      .from(inventoryItemQuants)
      .where(
        and(eq(inventoryItemQuants.inventoryItemId, inventoryItemId), eq(inventoryItemQuants.siteId, siteId)),
      )}), 0)`.mapWith(Number),
    openPurchaseNumbers: sql<string[]>`coalesce((${qb
      .select({ numbers: sql`array_agg(distinct ${purchases.purchaseNumber} order by ${purchases.purchaseNumber})` })
      .from(purchases)
      .innerJoin(purchaseItems, eq(purchaseItems.purchaseId, purchases.id))
      .where(
        and(
          eq(purchaseItems.siteId, siteId),
          eq(purchases.status, PurchaseStatusValues.OPEN),
          eq(purchaseItems.inventoryItemId, inventoryItemId),
        ),
      )}), '{}')`,
    openPurchaseOrderNumbers: sql<string[]>`coalesce((${qb
      .select({
        numbers: sql`array_agg(distinct ${purchaseOrders.poNumber} order by ${purchaseOrders.poNumber})`,
      })
      .from(purchaseOrders)
      .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.purchaseOrderId, purchaseOrders.id))
      .where(
        and(
          eq(purchaseOrders.siteId, siteId),
          notInArray(purchaseOrders.status, CLOSED_PURCHASE_ORDER_STATUSES),
          eq(purchaseOrderItems.inventoryItemId, inventoryItemId),
          sql`${purchaseOrderItemOpenQty} > 0`,
        ),
      )}), '{}')`,
    draftAdjustmentCodes: sql<string[]>`coalesce((${qb
      .select({ codes: sql`array_agg(${stockAdjustments.code} order by ${stockAdjustments.code})` })
      .from(stockAdjustments)
      .where(
        and(
          eq(stockAdjustments.siteId, siteId),
          eq(stockAdjustments.status, StockAdjustmentStatusValues.DRAFT),
          eq(stockAdjustments.inventoryItemId, inventoryItemId),
        ),
      )}), '{}')`,
    draftReceiptNumbers: sql<string[]>`coalesce((${qb
      .select({ numbers: sql`array_agg(distinct ${goodsReceipts.grNumber} order by ${goodsReceipts.grNumber})` })
      .from(goodsReceipts)
      .innerJoin(goodsReceiptItems, eq(goodsReceiptItems.goodsReceiptId, goodsReceipts.id))
      .where(
        and(
          eq(goodsReceipts.siteId, siteId),
          eq(goodsReceipts.status, GoodsReceiptStatusValues.DRAFT),
          eq(goodsReceiptItems.inventoryItemId, inventoryItemId),
        ),
      )}), '{}')`,
    incomingTransferCount: sql<number>`(${qb
      .select({ count: sql`count(*)` })
      .from(stockTransfers)
      .where(
        and(
          eq(stockTransfers.toSiteId, siteId),
          inArray(stockTransfers.status, [StockTransferStatusValues.REQUESTED, StockTransferStatusValues.IN_TRANSIT]),
          eq(stockTransfers.inventoryItemId, inventoryItemId),
        ),
      )})`.mapWith(Number),
  };
}

export type SiteItemUsageSql = ReturnType<typeof siteItemUsageSql>;

// Whether nothing in the usage holds the item at the site any more, so the site may stop carrying it
export function siteItemRemovableSql(usage: SiteItemUsageSql): SQL<boolean> {
  return sql<boolean>`(${usage.onHand} <= 0
    and cardinality(${usage.openPurchaseNumbers}) = 0
    and cardinality(${usage.openPurchaseOrderNumbers}) = 0
    and cardinality(${usage.draftAdjustmentCodes}) = 0
    and cardinality(${usage.draftReceiptNumbers}) = 0
    and ${usage.incomingTransferCount} = 0)`;
}
