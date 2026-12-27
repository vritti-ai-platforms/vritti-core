import { sql } from '@vritti/api-sdk/drizzle-orm';
import { bigint, check, decimal, index, timestamp, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, siteDocumentColumns, siteDocumentPolicies } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { costSourceTypeEnum, valuationChangeKindEnum } from './enums';
import { inventoryItemSites } from './inventory-item-sites';

export const inventoryItemSiteValuationChanges = commerceSchema.table(
  'inventory_item_site_valuation_changes',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    ...siteDocumentColumns(),
    inventoryItemSiteId: uuid('inventory_item_site_id')
      .notNull()
      .references(() => inventoryItemSites.id, { onDelete: 'cascade' }),
    kind: valuationChangeKindEnum('kind').notNull(),
    onHandBefore: decimal('on_hand_before', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    quantity: decimal('quantity', { precision: 12, scale: 3, mode: 'number' }),
    value: bigint('value', { mode: 'bigint' }),
    priceBefore: bigint('price_before', { mode: 'bigint' }),
    priceAfter: bigint('price_after', { mode: 'bigint' }).notNull(),
    valueAfter: bigint('value_after', { mode: 'bigint' }),
    priceDifference: bigint('price_difference', { mode: 'bigint' }).notNull().default(0n),
    uncoveredDifference: bigint('uncovered_difference', { mode: 'bigint' }).notNull().default(0n),
    sourceType: costSourceTypeEnum('source_type'),
    sourceId: uuid('source_id'),
    changedBy: uuid('changed_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_item_site_valuation_changes_item_site').on(table.inventoryItemSiteId, table.createdAt),
    check('inventory_item_site_valuation_changes_price_chk', sql`${table.priceAfter} > 0`),
    ...siteDocumentPolicies(),
  ],
);

export type InventoryItemSiteValuationChange = typeof inventoryItemSiteValuationChanges.$inferSelect;
export type NewInventoryItemSiteValuationChange = typeof inventoryItemSiteValuationChanges.$inferInsert;
