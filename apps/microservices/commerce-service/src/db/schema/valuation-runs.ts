import { sql } from '@vritti/api-sdk/drizzle-orm';
import { bigint, decimal, index, integer, timestamp, unique, uuid, varchar } from '@vritti/api-sdk/drizzle-pg-core';
import {
  organizationIdColumn,
  scopeFromOwnerPolicies,
  siteDocumentColumns,
  siteDocumentPolicies,
} from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { valuationRunMethodEnum } from './enums';
import { inventoryItemSites } from './inventory-item-sites';

export const valuationRuns = commerceSchema.table(
  'valuation_runs',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    ...siteDocumentColumns(),
    method: valuationRunMethodEnum('method').notNull(),
    currencyCode: varchar('currency_code', { length: 3 }).notNull(),
    itemCount: integer('item_count').notNull().default(0),
    bookValue: bigint('book_value', { mode: 'bigint' }).notNull().default(0n),
    runValue: bigint('run_value', { mode: 'bigint' }).notNull().default(0n),
    runBy: uuid('run_by').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_valuation_runs_site').on(table.siteId, table.createdAt), ...siteDocumentPolicies()],
);

export type ValuationRun = typeof valuationRuns.$inferSelect;
export type NewValuationRun = typeof valuationRuns.$inferInsert;

export const valuationRunItems = commerceSchema.table(
  'valuation_run_items',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    valuationRunId: uuid('valuation_run_id')
      .notNull()
      .references(() => valuationRuns.id, { onDelete: 'cascade' }),
    inventoryItemSiteId: uuid('inventory_item_site_id')
      .notNull()
      .references(() => inventoryItemSites.id, { onDelete: 'cascade' }),
    onHand: decimal('on_hand', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    bookValue: bigint('book_value', { mode: 'bigint' }).notNull(),
    runValue: bigint('run_value', { mode: 'bigint' }).notNull(),
    uncoveredQuantity: decimal('uncovered_quantity', { precision: 12, scale: 3, mode: 'number' }).notNull().default(0),
  },
  (table) => [
    unique('uq_valuation_run_items').on(table.valuationRunId, table.inventoryItemSiteId),
    ...scopeFromOwnerPolicies({ owner: valuationRuns, fk: table.valuationRunId, ownerIs: 'siteDocument' }),
  ],
);

export type ValuationRunItem = typeof valuationRunItems.$inferSelect;
export type NewValuationRunItem = typeof valuationRunItems.$inferInsert;
