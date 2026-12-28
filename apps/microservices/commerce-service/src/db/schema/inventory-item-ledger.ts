import { sql } from '@vritti/api-sdk/drizzle-orm';
import { bigint, decimal, index, integer, text, timestamp, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, siteDocumentColumns, siteDocumentPolicies } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { inventoryItemLedgerReferenceTypeEnum, inventoryItemLedgerTypeEnum } from './enums';
import { inventoryItems } from './inventory-items';

export const inventoryItemLedger = commerceSchema.table(
  'inventory_item_ledger',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    ...siteDocumentColumns(),
    inventoryItemId: uuid('inventory_item_id')
      .notNull()
      .references(() => inventoryItems.id, { onDelete: 'cascade' }),
    type: inventoryItemLedgerTypeEnum('type').notNull(),
    quantity: decimal('quantity', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    packQty: integer('pack_qty'),
    value: bigint('value', { mode: 'bigint' }),
    referenceType: inventoryItemLedgerReferenceTypeEnum('reference_type'),
    referenceId: uuid('reference_id'),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_inventory_item_ledger_item').on(table.inventoryItemId),
    index('idx_inventory_item_ledger_site').on(table.siteId),
    index('idx_inventory_item_ledger_ref').on(table.referenceType, table.referenceId),
    index('idx_inventory_item_ledger_created').on(table.inventoryItemId, table.createdAt),
    ...siteDocumentPolicies(),
  ],
);

export type InventoryItemLedgerEntry = typeof inventoryItemLedger.$inferSelect;
export type NewInventoryItemLedgerEntry = typeof inventoryItemLedger.$inferInsert;
