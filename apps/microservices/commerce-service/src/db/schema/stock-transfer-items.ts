import { sql } from '@vritti/api-sdk/drizzle-orm';
import { check, date, decimal, index, text, timestamp, uniqueIndex, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, scopeFromOwnerPolicies } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { inventoryItems } from './inventory-items';
import { purchaseItemAllocations } from './purchase-item-allocations';
import { stockTransfers } from './stock-transfers';
import { uom } from './uom';

export const stockTransferItems = commerceSchema.table(
  'stock_transfer_items',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    stockTransferId: uuid('stock_transfer_id')
      .notNull()
      .references(() => stockTransfers.id, { onDelete: 'cascade' }),
    inventoryItemId: uuid('inventory_item_id')
      .notNull()
      .references(() => inventoryItems.id, { onDelete: 'restrict' }),
    uomId: uuid('uom_id')
      .notNull()
      .references(() => uom.id, { onDelete: 'restrict' }),
    unitQty: decimal('unit_qty', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    stockQty: decimal('stock_qty', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    purchaseItemAllocationId: uuid('purchase_item_allocation_id').references(() => purchaseItemAllocations.id, {
      onDelete: 'restrict',
    }),
    neededBy: date('needed_by', { mode: 'string' }),
    cancelledStockQty: decimal('cancelled_stock_qty', { precision: 12, scale: 3, mode: 'number' }).notNull().default(0),
    cancelReason: text('cancel_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index('idx_stock_transfer_items_transfer').on(table.stockTransferId),
    index('idx_stock_transfer_items_item').on(table.inventoryItemId),
    index('idx_stock_transfer_items_allocation').on(table.purchaseItemAllocationId),
    uniqueIndex('uq_stock_transfer_items_manual_item')
      .on(table.stockTransferId, table.inventoryItemId)
      .where(sql`${table.purchaseItemAllocationId} is null`),
    check('stock_transfer_items_unit_qty_chk', sql`${table.unitQty} > 0`),
    check('stock_transfer_items_stock_qty_chk', sql`${table.stockQty} > 0`),
    check(
      'stock_transfer_items_cancelled_chk',
      sql`${table.cancelledStockQty} >= 0 and ${table.cancelledStockQty} <= ${table.stockQty}`,
    ),
    check(
      'stock_transfer_items_cancel_reason_chk',
      sql`${table.cancelledStockQty} = 0 or ${table.cancelReason} is not null`,
    ),
    ...scopeFromOwnerPolicies({
      owner: stockTransfers,
      fk: table.stockTransferId,
      ownerIs: 'siteDocumentWithPurchasingOrgGrouped',
    }),
  ],
);

export type StockTransferItem = typeof stockTransferItems.$inferSelect;
export type NewStockTransferItem = typeof stockTransferItems.$inferInsert;
