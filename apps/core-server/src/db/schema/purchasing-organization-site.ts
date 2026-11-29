import { sql } from '@vritti/api-sdk/drizzle-orm';
import { boolean, index, pgPolicy, timestamp, uniqueIndex, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import { coreSchema } from './core-schema';
import { organizations } from './organizations';
import { purchasingOrganizations } from './purchasing-organization';
import { sites } from './site';

export const purchasingOrganizationSites = coreSchema.table(
  'purchasing_organization_sites',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: uuid('organization_id')
      .notNull()
      .default(sql.raw("cast(current_setting('app.org_id') as uuid)"))
      .references(() => organizations.id, { onDelete: 'cascade' }),
    purchasingOrganizationId: uuid('purchasing_organization_id')
      .notNull()
      .references(() => purchasingOrganizations.id, { onDelete: 'cascade' }),
    siteId: uuid('site_id')
      .notNull()
      .references(() => sites.id, { onDelete: 'cascade' }),
    // The purchasing organization the site's needs go to by default; a site has exactly one
    isStandard: boolean('is_standard').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('purchasing_organization_sites_unique').on(table.purchasingOrganizationId, table.siteId),
    uniqueIndex('purchasing_organization_sites_standard_unique').on(table.siteId).where(sql`is_standard`),
    index('purchasing_organization_sites_site_id_idx').on(table.siteId),
    pgPolicy('org_isolation', {
      for: 'all',
      using: sql`organization_id = (select nullif(current_setting('app.org_id', true), '')::uuid)`,
    }),
  ],
);

export type PurchasingOrganizationSite = typeof purchasingOrganizationSites.$inferSelect;
export type NewPurchasingOrganizationSite = typeof purchasingOrganizationSites.$inferInsert;
