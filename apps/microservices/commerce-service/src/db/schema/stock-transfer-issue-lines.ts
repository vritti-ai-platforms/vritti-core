import { sql } from '@vritti/api-sdk/drizzle-orm';
import { bigint, check, decimal, index, timestamp, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, scopeFromOwnerPolicies } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { inventoryItemLots } from './inventory-item-lots';
import { inventoryItemQuants } from './inventory-item-quants';
import { locations } from './locations';
import { stockTransferIssues } from './stock-transfer-issues';
import { stockTransferItems } from './stock-transfer-items';
import { suppliers } from './suppliers';

export const stockTransferIssueLines = commerceSchema.table(
  'stock_transfer_issue_lines',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    issueId: uuid('issue_id')
      .notNull()
      .references(() => stockTransferIssues.id, { onDelete: 'cascade' }),
    stockTransferItemId: uuid('stock_transfer_item_id')
      .notNull()
      .references(() => stockTransferItems.id, { onDelete: 'restrict' }),
    sourceQuantId: uuid('source_quant_id')
      .notNull()
      .references(() => inventoryItemQuants.id, { onDelete: 'restrict' }),
    locationId: uuid('location_id')
      .notNull()
      .references(() => locations.id, { onDelete: 'restrict' }),
    lotId: uuid('lot_id').references(() => inventoryItemLots.id, { onDelete: 'restrict' }),
    supplierId: uuid('supplier_id').references(() => suppliers.id, { onDelete: 'restrict' }),
    stockQty: decimal('stock_qty', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    unitCost: bigint('unit_cost', { mode: 'bigint' }).notNull(),
    unitPrice: bigint('unit_price', { mode: 'bigint' }),
    transitQuantId: uuid('transit_quant_id')
      .notNull()
      .references(() => inventoryItemQuants.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_stock_transfer_issue_lines_issue').on(table.issueId),
    index('idx_stock_transfer_issue_lines_item').on(table.stockTransferItemId),
    index('idx_stock_transfer_issue_lines_transit_quant').on(table.transitQuantId),
    check('stock_transfer_issue_lines_qty_chk', sql`${table.stockQty} > 0`),
    check('stock_transfer_issue_lines_unit_cost_chk', sql`${table.unitCost} > 0`),
    check('stock_transfer_issue_lines_unit_price_chk', sql`${table.unitPrice} is null or ${table.unitPrice} > 0`),
    ...scopeFromOwnerPolicies({ owner: stockTransferIssues, fk: table.issueId, ownerIs: 'siteDocument' }),
  ],
);

export type StockTransferIssueLine = typeof stockTransferIssueLines.$inferSelect;
export type NewStockTransferIssueLine = typeof stockTransferIssueLines.$inferInsert;
