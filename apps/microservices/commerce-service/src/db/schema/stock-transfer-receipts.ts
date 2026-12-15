import { sql } from '@vritti/api-sdk/drizzle-orm';
import { date, index, timestamp, unique, uuid, varchar } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, siteDocumentColumns, siteDocumentPolicies } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { stockTransfers } from './stock-transfers';

export const stockTransferReceipts = commerceSchema.table(
  'stock_transfer_receipts',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    ...siteDocumentColumns(),
    stockTransferId: uuid('stock_transfer_id')
      .notNull()
      .references(() => stockTransfers.id, { onDelete: 'restrict' }),
    supplyingSiteId: uuid('supplying_site_id').notNull(),
    receiptNumber: varchar('receipt_number', { length: 50 }).notNull(),
    receiptDate: date('receipt_date', { mode: 'string' }).notNull(),
    postedBy: uuid('posted_by').notNull(),
    postedAt: timestamp('posted_at', { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('uq_stock_transfer_receipts_org_receipt_number').on(table.organizationId, table.receiptNumber),
    index('idx_stock_transfer_receipts_transfer').on(table.stockTransferId),
    index('idx_stock_transfer_receipts_site').on(table.organizationId, table.siteId),
    ...siteDocumentPolicies({ readByOwnerSite: table.supplyingSiteId }),
  ],
);

export type StockTransferReceipt = typeof stockTransferReceipts.$inferSelect;
export type NewStockTransferReceipt = typeof stockTransferReceipts.$inferInsert;
