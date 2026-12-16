import { and, eq, isNull, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { type AnyPgColumn, QueryBuilder } from '@vritti/api-sdk/drizzle-pg-core';
import {
  type StockTransferReceiptLineType,
  StockTransferReceiptLineTypeValues,
  type StockTransferStatus,
  StockTransferStatusValues,
} from './enums';
import { stockTransferIssueLines } from './stock-transfer-issue-lines';
import { stockTransferIssues } from './stock-transfer-issues';
import { stockTransferItems } from './stock-transfer-items';
import { stockTransferReceiptLines } from './stock-transfer-receipt-lines';

const qb = new QueryBuilder();

// Every quantity below is in the item's stock unit, 0 where nothing is there yet

// How much of a transfer item is issued, an issue taken back no longer counting
export function itemIssuedStockQty(transferItemId: AnyPgColumn): SQL<number> {
  return sql<number>`coalesce((${qb
    .select({ total: sql`sum(${stockTransferIssueLines.stockQty})` })
    .from(stockTransferIssueLines)
    .innerJoin(stockTransferIssues, eq(stockTransferIssues.id, stockTransferIssueLines.issueId))
    .where(
      and(eq(stockTransferIssueLines.stockTransferItemId, transferItemId), isNull(stockTransferIssues.reversedAt)),
    )}), 0)`.mapWith(Number);
}

// How much of a transfer item's issued stock is received, or written off
export function itemSettledStockQty(transferItemId: AnyPgColumn, lineType: StockTransferReceiptLineType): SQL<number> {
  return sql<number>`coalesce((${qb
    .select({ total: sql`sum(${stockTransferReceiptLines.stockQty})` })
    .from(stockTransferReceiptLines)
    .innerJoin(stockTransferIssueLines, eq(stockTransferIssueLines.id, stockTransferReceiptLines.issueLineId))
    .where(
      and(
        eq(stockTransferIssueLines.stockTransferItemId, transferItemId),
        eq(stockTransferReceiptLines.lineType, lineType),
      ),
    )}), 0)`.mapWith(Number);
}

// The statuses whose lines are still coming to the receiving site: drafted, and requested
export const INCOMING_TRANSFER_STATUSES: StockTransferStatus[] = [
  StockTransferStatusValues.DRAFT,
  StockTransferStatusValues.REQUESTED,
];

// The statuses whose lines the supplying site has promised to issue: requested
export const COMMITTING_TRANSFER_STATUSES: StockTransferStatus[] = [StockTransferStatusValues.REQUESTED];

// How much of the outer transfer item is still coming to the receiving site, in transit included: requested less
// cancelled, received and written off
export function itemIncomingStockQty(): SQL<number> {
  return sql<number>`(${stockTransferItems.stockQty} - ${stockTransferItems.cancelledStockQty} - ${itemSettledStockQty(stockTransferItems.id, StockTransferReceiptLineTypeValues.RECEIVED)} - ${itemSettledStockQty(stockTransferItems.id, StockTransferReceiptLineTypeValues.WRITTEN_OFF)})`.mapWith(
    Number,
  );
}

// How much of the outer transfer item is still due to arrive in all: requested less cancelled and written off — what
// is lost on the way closes, as a cancelled quantity does
export function itemDueStockQty(): SQL<number> {
  return sql<number>`(${stockTransferItems.stockQty} - ${stockTransferItems.cancelledStockQty} - ${itemSettledStockQty(stockTransferItems.id, StockTransferReceiptLineTypeValues.WRITTEN_OFF)})`.mapWith(
    Number,
  );
}

// How much of the outer transfer item the supplying site still has to issue: requested less cancelled and issued
export function itemToIssueStockQty(): SQL<number> {
  return sql<number>`(${stockTransferItems.stockQty} - ${stockTransferItems.cancelledStockQty} - ${itemIssuedStockQty(stockTransferItems.id)})`.mapWith(
    Number,
  );
}

// How much of an issue line is received or written off, either way
export function issueLineSettledStockQty(issueLineId: AnyPgColumn): SQL<number> {
  return sql<number>`coalesce((${qb
    .select({ total: sql`sum(${stockTransferReceiptLines.stockQty})` })
    .from(stockTransferReceiptLines)
    .where(eq(stockTransferReceiptLines.issueLineId, issueLineId))}), 0)`.mapWith(Number);
}

// How much of a transfer's items is requested, and how much of that is cancelled
export function transferItemsStockQty(transferId: AnyPgColumn, column: 'stockQty' | 'cancelledStockQty'): SQL<number> {
  return sql<number>`coalesce((${qb
    .select({ total: sql`sum(${stockTransferItems[column]})` })
    .from(stockTransferItems)
    .where(eq(stockTransferItems.stockTransferId, transferId))}), 0)`.mapWith(Number);
}

// How much of a transfer's items is issued, an issue taken back no longer counting
export function transferIssuedStockQty(transferId: AnyPgColumn): SQL<number> {
  return sql<number>`coalesce((${qb
    .select({ total: sql`sum(${stockTransferIssueLines.stockQty})` })
    .from(stockTransferIssueLines)
    .innerJoin(stockTransferIssues, eq(stockTransferIssues.id, stockTransferIssueLines.issueId))
    .innerJoin(stockTransferItems, eq(stockTransferItems.id, stockTransferIssueLines.stockTransferItemId))
    .where(
      and(eq(stockTransferItems.stockTransferId, transferId), isNull(stockTransferIssues.reversedAt)),
    )}), 0)`.mapWith(Number);
}

// How much of a transfer's issued stock is received, or written off
export function transferSettledStockQty(transferId: AnyPgColumn, lineType: StockTransferReceiptLineType): SQL<number> {
  return sql<number>`coalesce((${qb
    .select({ total: sql`sum(${stockTransferReceiptLines.stockQty})` })
    .from(stockTransferReceiptLines)
    .innerJoin(stockTransferIssueLines, eq(stockTransferIssueLines.id, stockTransferReceiptLines.issueLineId))
    .innerJoin(stockTransferItems, eq(stockTransferItems.id, stockTransferIssueLines.stockTransferItemId))
    .where(
      and(eq(stockTransferItems.stockTransferId, transferId), eq(stockTransferReceiptLines.lineType, lineType)),
    )}), 0)`.mapWith(Number);
}

// A transfer's progress, summed over its items in their stock units
export function transferProgress(transferId: AnyPgColumn) {
  return {
    requestedQty: transferItemsStockQty(transferId, 'stockQty'),
    cancelledQty: transferItemsStockQty(transferId, 'cancelledStockQty'),
    issuedQty: transferIssuedStockQty(transferId),
    receivedQty: transferSettledStockQty(transferId, StockTransferReceiptLineTypeValues.RECEIVED),
    writtenOffQty: transferSettledStockQty(transferId, StockTransferReceiptLineTypeValues.WRITTEN_OFF),
  };
}
