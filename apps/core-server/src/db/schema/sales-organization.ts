import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  boolean,
  codeCheck,
  index,
  integer,
  jsonb,
  pgPolicy,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import type { FeatureLocks } from '@vritti/platform/licensing';
import { coreSchema } from './core-schema';
import { legalEntities } from './legal-entity';
import { organizations } from './organizations';

const orgIsolation = () =>
  pgPolicy('org_isolation', {
    for: 'all',
    using: sql`organization_id = (select nullif(current_setting('app.org_id', true), '')::uuid)`,
  });

// The selling unit of one legal entity (SAP's sales organization): it owns online orders, sales prices and the prices
// it charges the organization's other companies; a legal entity may have several
export const salesOrganizations = coreSchema.table(
  'sales_organizations',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: uuid('organization_id')
      .notNull()
      .default(sql.raw("cast(current_setting('app.org_id') as uuid)"))
      .references(() => organizations.id, { onDelete: 'cascade' }),
    legalEntityId: uuid('legal_entity_id')
      .notNull()
      .references(() => legalEntities.id, { onDelete: 'restrict' }),
    name: varchar('name', { length: 255 }).notNull(),
    code: varchar('code', { length: 100 }).notNull(),
    // Per-feature lock deny-list gating SALES_ORG-scope features here; null = inherit the full plan
    featureLocks: jsonb('feature_locks').$type<FeatureLocks>(),
    isActive: boolean('is_active').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('sales_organizations_organization_id_idx').on(table.organizationId),
    index('sales_organizations_legal_entity_id_idx').on(table.legalEntityId),
    uniqueIndex('sales_organizations_org_code_unique').on(table.organizationId, table.code),
    // A sales area names it with the sales org's legal entity, so the pair must be unique
    unique('sales_organizations_id_legal_entity_unique').on(table.id, table.legalEntityId),
    codeCheck('sales_organizations_code_chk', table.code),
    orgIsolation(),
  ],
);

export type SalesOrganization = typeof salesOrganizations.$inferSelect;
export type NewSalesOrganization = typeof salesOrganizations.$inferInsert;

// The organization's product lines (SAP's divisions): every offering belongs to one, and a sales org sells some of
// them; each organization has "General"
export const divisions = coreSchema.table(
  'divisions',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: uuid('organization_id')
      .notNull()
      .default(sql.raw("cast(current_setting('app.org_id') as uuid)"))
      .references(() => organizations.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 255 }).notNull(),
    code: varchar('code', { length: 100 }).notNull(),
    isActive: boolean('is_active').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('divisions_organization_id_idx').on(table.organizationId),
    uniqueIndex('divisions_org_code_unique').on(table.organizationId, table.code),
    codeCheck('divisions_code_chk', table.code),
    orgIsolation(),
  ],
);

export type Division = typeof divisions.$inferSelect;
export type NewDivision = typeof divisions.$inferInsert;

// The divisions a sales org sells (SAP's sales org ↔ division assignment)
export const salesOrganizationDivisions = coreSchema.table(
  'sales_organization_divisions',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: uuid('organization_id')
      .notNull()
      .default(sql.raw("cast(current_setting('app.org_id') as uuid)"))
      .references(() => organizations.id, { onDelete: 'cascade' }),
    salesOrganizationId: uuid('sales_organization_id')
      .notNull()
      .references(() => salesOrganizations.id, { onDelete: 'cascade' }),
    divisionId: uuid('division_id')
      .notNull()
      .references(() => divisions.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    // Sales areas name the pair, so it must be unique
    unique('sales_organization_divisions_unique').on(table.salesOrganizationId, table.divisionId),
    index('sales_organization_divisions_division_id_idx').on(table.divisionId),
    orgIsolation(),
  ],
);

export type SalesOrganizationDivision = typeof salesOrganizationDivisions.$inferSelect;
export type NewSalesOrganizationDivision = typeof salesOrganizationDivisions.$inferInsert;

// The organization's ways of selling (SAP's distribution channels) — wholesale, retail, online; each organization has
// "Intercompany", the channel its companies sell to each other through
export const distributionChannels = coreSchema.table(
  'distribution_channels',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: uuid('organization_id')
      .notNull()
      .default(sql.raw("cast(current_setting('app.org_id') as uuid)"))
      .references(() => organizations.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 255 }).notNull(),
    code: varchar('code', { length: 100 }).notNull(),
    isActive: boolean('is_active').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('distribution_channels_organization_id_idx').on(table.organizationId),
    uniqueIndex('distribution_channels_org_code_unique').on(table.organizationId, table.code),
    codeCheck('distribution_channels_code_chk', table.code),
    orgIsolation(),
  ],
);

export type DistributionChannel = typeof distributionChannels.$inferSelect;
export type NewDistributionChannel = typeof distributionChannels.$inferInsert;

// The channels a sales org sells through (SAP's sales org ↔ distribution channel assignment)
export const salesOrganizationChannels = coreSchema.table(
  'sales_organization_channels',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: uuid('organization_id')
      .notNull()
      .default(sql.raw("cast(current_setting('app.org_id') as uuid)"))
      .references(() => organizations.id, { onDelete: 'cascade' }),
    salesOrganizationId: uuid('sales_organization_id')
      .notNull()
      .references(() => salesOrganizations.id, { onDelete: 'cascade' }),
    distributionChannelId: uuid('distribution_channel_id')
      .notNull()
      .references(() => distributionChannels.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    // Sales areas and delivering sites name the pair, so it must be unique
    unique('sales_organization_channels_unique').on(table.salesOrganizationId, table.distributionChannelId),
    index('sales_organization_channels_channel_id_idx').on(table.distributionChannelId),
    orgIsolation(),
  ],
);

export type SalesOrganizationChannel = typeof salesOrganizationChannels.$inferSelect;
export type NewSalesOrganizationChannel = typeof salesOrganizationChannels.$inferInsert;
