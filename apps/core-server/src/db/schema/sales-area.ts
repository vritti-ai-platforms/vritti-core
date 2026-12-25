import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  boolean,
  foreignKey,
  index,
  pgPolicy,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from '@vritti/api-sdk/drizzle-pg-core';
import { coreSchema } from './core-schema';
import { organizations } from './organizations';
import { salesOrganizationChannels, salesOrganizationDivisions, salesOrganizations } from './sales-organization';
import { sites } from './site';

const orgIsolation = () =>
  pgPolicy('org_isolation', {
    for: 'all',
    using: sql`organization_id = (select nullif(current_setting('app.org_id', true), '')::uuid)`,
  });

// A sales org selling through one of its channels one of its divisions (SAP's sales area); prices, customer terms and the
// internal supply of a site belong to one
export const salesAreas = coreSchema.table(
  'sales_areas',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: uuid('organization_id')
      .notNull()
      .default(sql.raw("cast(current_setting('app.org_id') as uuid)"))
      .references(() => organizations.id, { onDelete: 'cascade' }),
    salesOrganizationId: uuid('sales_organization_id').notNull(),
    // The sales org's legal entity, so a site's internal supply sales area can be held to the site's own legal entity
    legalEntityId: uuid('legal_entity_id').notNull(),
    distributionChannelId: uuid('distribution_channel_id').notNull(),
    divisionId: uuid('division_id').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('sales_areas_unique').on(table.salesOrganizationId, table.distributionChannelId, table.divisionId),
    unique('sales_areas_id_legal_entity_unique').on(table.id, table.legalEntityId),
    index('sales_areas_channel_idx').on(table.salesOrganizationId, table.distributionChannelId),
    index('sales_areas_division_idx').on(table.salesOrganizationId, table.divisionId),
    foreignKey({
      name: 'sales_areas_sales_organization_fk',
      columns: [table.salesOrganizationId, table.legalEntityId],
      foreignColumns: [salesOrganizations.id, salesOrganizations.legalEntityId],
    }).onDelete('cascade'),
    // Only a channel and a division the sales org has switched on; checked at the end of the statement, so deleting the
    // sales org takes its sales areas and switched-on channels and divisions together
    foreignKey({
      name: 'sales_areas_channel_fk',
      columns: [table.salesOrganizationId, table.distributionChannelId],
      foreignColumns: [salesOrganizationChannels.salesOrganizationId, salesOrganizationChannels.distributionChannelId],
    }),
    foreignKey({
      name: 'sales_areas_division_fk',
      columns: [table.salesOrganizationId, table.divisionId],
      foreignColumns: [salesOrganizationDivisions.salesOrganizationId, salesOrganizationDivisions.divisionId],
    }),
    orgIsolation(),
  ],
);

export type SalesArea = typeof salesAreas.$inferSelect;
export type NewSalesArea = typeof salesAreas.$inferInsert;

// A site allowed to ship for a sales org's channel (SAP's sales org / distribution channel ↔ plant assignment); a site
// of any legal entity of the organization, and of several sales orgs
export const salesOrganizationChannelSites = coreSchema.table(
  'sales_organization_channel_sites',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: uuid('organization_id')
      .notNull()
      .default(sql.raw("cast(current_setting('app.org_id') as uuid)"))
      .references(() => organizations.id, { onDelete: 'cascade' }),
    salesOrganizationId: uuid('sales_organization_id')
      .notNull()
      .references(() => salesOrganizations.id, { onDelete: 'cascade' }),
    distributionChannelId: uuid('distribution_channel_id').notNull(),
    siteId: uuid('site_id')
      .notNull()
      .references(() => sites.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('sales_organization_channel_sites_unique').on(
      table.salesOrganizationId,
      table.distributionChannelId,
      table.siteId,
    ),
    index('sales_organization_channel_sites_site_id_idx').on(table.siteId),
    // Only a channel the sales org has switched on; checked at the end of the statement, like the sales area's
    foreignKey({
      name: 'sales_organization_channel_sites_channel_fk',
      columns: [table.salesOrganizationId, table.distributionChannelId],
      foreignColumns: [salesOrganizationChannels.salesOrganizationId, salesOrganizationChannels.distributionChannelId],
    }),
    orgIsolation(),
  ],
);

export type SalesOrganizationChannelSite = typeof salesOrganizationChannelSites.$inferSelect;
export type NewSalesOrganizationChannelSite = typeof salesOrganizationChannelSites.$inferInsert;
