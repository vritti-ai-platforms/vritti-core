import { sql } from '@vritti/api-sdk/drizzle-orm';
import { check, decimal, index, timestamp, unique, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { inventoryItemLots } from './inventory-item-lots';
import { uom } from './uom';

// What a batch was measured at: so many of the unit (10 wheels) came to so many of the item's stock unit (103.045 kg)
export const inventoryItemLotUomSizes = commerceSchema.table(
  'inventory_item_lot_uom_sizes',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    lotId: uuid('lot_id')
      .notNull()
      .references(() => inventoryItemLots.id, { onDelete: 'cascade' }),
    uomId: uuid('uom_id')
      .notNull()
      .references(() => uom.id, { onDelete: 'restrict' }),
    uomQty: decimal('uom_qty', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    primaryUomQty: decimal('primary_uom_qty', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('uq_inventory_item_lot_uom_sizes_lot_uom').on(table.lotId, table.uomId),
    index('idx_inventory_item_lot_uom_sizes_uom').on(table.uomId),
    check('inventory_item_lot_uom_sizes_qty_chk', sql`${table.uomQty} > 0 AND ${table.primaryUomQty} > 0`),
    orgIsolationPolicy(),
  ],
);

export type InventoryItemLotUomSize = typeof inventoryItemLotUomSizes.$inferSelect;
export type NewInventoryItemLotUomSize = typeof inventoryItemLotUomSizes.$inferInsert;
