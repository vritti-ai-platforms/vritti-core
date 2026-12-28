import { sql } from '@vritti/api-sdk/drizzle-orm';
import { decimal, index, integer, timestamp, unique, uuid, varchar } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { inventoryItems } from './inventory-items';
import { orderItems } from './orders';
import { uom } from './uom';

export const orderItemComponents = commerceSchema.table(
  'order_item_components',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    orderItemId: uuid('order_item_id')
      .notNull()
      .references(() => orderItems.id, { onDelete: 'cascade' }),
    inventoryItemId: uuid('inventory_item_id')
      .notNull()
      .references(() => inventoryItems.id),
    uomId: uuid('uom_id')
      .notNull()
      .references(() => uom.id),
    quantity: decimal('quantity', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    usualStockQty: decimal('usual_stock_qty', { precision: 12, scale: 3, mode: 'number' }),
    inventoryItemName: varchar('inventory_item_name', { length: 255 }).notNull(),
    inventoryItemSku: varchar('inventory_item_sku', { length: 100 }).notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('uq_order_item_components_item_inventory_uom').on(table.orderItemId, table.inventoryItemId, table.uomId),
    index('idx_order_item_components_inventory_item').on(table.inventoryItemId),
    orgIsolationPolicy(),
  ],
);

export type OrderItemComponent = typeof orderItemComponents.$inferSelect;
export type NewOrderItemComponent = typeof orderItemComponents.$inferInsert;
