import { sql } from '@vritti/api-sdk/drizzle-orm';
import { check, decimal, index, text, timestamp, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, scopeFromOwnerPolicies } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import {
  StockTransferReceiptLineTypeValues,
  stockTransferLossBearerEnum,
  stockTransferReceiptLineTypeEnum,
} from './enums';
import { inventoryItemQuants } from './inventory-item-quants';
import { locations } from './locations';
import { stockTransferIssueLines } from './stock-transfer-issue-lines';
import { stockTransferReceipts } from './stock-transfer-receipts';

export const stockTransferReceiptLines = commerceSchema.table(
  'stock_transfer_receipt_lines',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    receiptId: uuid('receipt_id')
      .notNull()
      .references(() => stockTransferReceipts.id, { onDelete: 'cascade' }),
    issueLineId: uuid('issue_line_id')
      .notNull()
      .references(() => stockTransferIssueLines.id, { onDelete: 'restrict' }),
    lineType: stockTransferReceiptLineTypeEnum('line_type').notNull(),
    toLocationId: uuid('to_location_id').references(() => locations.id, { onDelete: 'restrict' }),
    quantId: uuid('quant_id').references(() => inventoryItemQuants.id, { onDelete: 'restrict' }),
    stockQty: decimal('stock_qty', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    reason: text('reason'),
    lossBorneBy: stockTransferLossBearerEnum('loss_borne_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_stock_transfer_receipt_lines_receipt').on(table.receiptId),
    index('idx_stock_transfer_receipt_lines_issue_line').on(table.issueLineId),
    check('stock_transfer_receipt_lines_qty_chk', sql`${table.stockQty} > 0`),
    check(
      'stock_transfer_receipt_lines_type_chk',
      sql`(${table.lineType} = ${sql.raw(`'${StockTransferReceiptLineTypeValues.RECEIVED}'`)} and ${table.toLocationId} is not null and ${table.quantId} is not null)
        or (${table.lineType} = ${sql.raw(`'${StockTransferReceiptLineTypeValues.WRITTEN_OFF}'`)} and ${table.toLocationId} is null and ${table.quantId} is null and ${table.reason} is not null)`,
    ),
    check(
      'stock_transfer_receipt_lines_loss_chk',
      sql`${table.lossBorneBy} is null or ${table.lineType} = ${sql.raw(`'${StockTransferReceiptLineTypeValues.WRITTEN_OFF}'`)}`,
    ),
    ...scopeFromOwnerPolicies({ owner: stockTransferReceipts, fk: table.receiptId, ownerIs: 'siteDocument' }),
  ],
);

export type StockTransferReceiptLine = typeof stockTransferReceiptLines.$inferSelect;
export type NewStockTransferReceiptLine = typeof stockTransferReceiptLines.$inferInsert;
