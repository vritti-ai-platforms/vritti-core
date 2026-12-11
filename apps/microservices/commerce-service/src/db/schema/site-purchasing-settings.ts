import { and, eq, exists, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { type AnyPgColumn, boolean, QueryBuilder, timestamp, unique, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import {
  organizationIdColumn,
  purchasingOrganizationIdColumn,
  siteDocumentColumns,
  siteDocumentPolicies,
} from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { locations } from './locations';

export const sitePurchasingSettings = commerceSchema.table(
  'site_purchasing_settings',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    ...siteDocumentColumns(),
    purchasingOrganizationId: purchasingOrganizationIdColumn().notNull(),
    sourcingRulesRequired: boolean('sourcing_rules_required').notNull().default(false),
    updateSupplierItemsFromOrders: boolean('update_supplier_items_from_orders').notNull().default(false),
    quarantineLocationId: uuid('quarantine_location_id').references(() => locations.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_site_purchasing_settings_site').on(table.siteId),
    ...siteDocumentPolicies({ purchasingOrgWritesOnly: true }),
  ],
);

export type SitePurchasingSettings = typeof sitePurchasingSettings.$inferSelect;
export type NewSitePurchasingSettings = typeof sitePurchasingSettings.$inferInsert;

// Whether the site buys every item only from what its purchasing organization set up as its suppliers' items
export function siteRequiresSourcingRules(siteId: AnyPgColumn | string): SQL {
  return exists(
    new QueryBuilder()
      .select({ one: sql`1` })
      .from(sitePurchasingSettings)
      .where(and(eq(sitePurchasingSettings.siteId, siteId), eq(sitePurchasingSettings.sourcingRulesRequired, true))),
  );
}
