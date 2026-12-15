import { type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  check,
  date,
  decimal,
  index,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, scopeFromOwnerPolicies } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { purchaseItemSourceEnum } from './enums';
import { inventoryItems } from './inventory-items';
import { purchases } from './purchases';
import { purchasingGroups } from './purchasing-groups';

export const purchaseItems = commerceSchema.table(
  'purchase_items',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    purchaseId: uuid('purchase_id')
      .notNull()
      .references(() => purchases.id, { onDelete: 'cascade' }),
    siteId: uuid('site_id').notNull(),
    purchasingGroupId: uuid('purchasing_group_id')
      .notNull()
      .references(() => purchasingGroups.id, { onDelete: 'restrict' }),
    inventoryItemId: uuid('inventory_item_id')
      .notNull()
      .references(() => inventoryItems.id, { onDelete: 'restrict' }),
    primaryQty: decimal('primary_qty', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    source: purchaseItemSourceEnum('source').notNull().default('MANUAL'),
    sourceId: uuid('source_id'),
    neededBy: date('needed_by', { mode: 'string' }),
    defaultOrderDate: date('default_order_date', { mode: 'string' }),
    notes: text('notes'),
    releasedAt: timestamp('released_at', { withTimezone: true }),
    releasedBy: uuid('released_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_purchase_items_purchase_site_item').on(table.purchaseId, table.siteId, table.inventoryItemId),
    uniqueIndex('uq_purchase_items_source').on(table.source, table.sourceId).where(sql`${table.sourceId} IS NOT NULL`),
    index('idx_purchase_items_inventory_item').on(table.inventoryItemId),
    index('idx_purchase_items_site').on(table.siteId),
    index('idx_purchase_items_purchasing_group').on(table.purchasingGroupId),
    check('purchase_items_primary_qty_chk', sql`${table.primaryQty} > 0`),
    ...scopeFromOwnerPolicies({
      owner: purchases,
      fk: table.purchaseId,
      ownerIs: 'purchasingOrgWithSiteWrites',
      purchasingGroups: true,
      ownSiteRows: true,
    }),
  ],
);

export type PurchaseItem = typeof purchaseItems.$inferSelect;
export type NewPurchaseItem = typeof purchaseItems.$inferInsert;

// The day the outer purchase item is priced and sourced on: its default order date, else when it is needed, else today
export const purchaseItemOrderDay = (today?: string): SQL<string> =>
  sql<string>`coalesce(${purchaseItems.defaultOrderDate}, ${purchaseItems.neededBy}, ${today === undefined ? sql`CURRENT_DATE` : sql`${today}::date`})`;
