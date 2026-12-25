import type { Address } from '@vritti/api-sdk/address';
import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  boolean,
  check,
  codeCheck,
  foreignKey,
  index,
  integer,
  jsonb,
  pgPolicy,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import type { WorkspaceFeatureLocks } from '@vritti/platform/licensing';
import { coreSchema } from './core-schema';
import { pickStrategyEnum, siteTypeEnum } from './enums';
import { legalEntities } from './legal-entity';
import { organizations } from './organizations';
import { salesAreas } from './sales-area';

export interface SiteMetadata {
  lat?: number;
  lng?: number;
  // A courier collecting from the site needs it
  phone?: string;
}

export const sites = coreSchema.table(
  'sites',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 255 }).notNull(),
    code: varchar('code', { length: 100 }).notNull(),
    type: siteTypeEnum('type').notNull(),
    appOverrides: jsonb('app_overrides').$type<Record<string, Record<string, unknown>>>(),
    inheritConfig: boolean('inherit_config').notNull().default(true),
    isActive: boolean('is_active').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    // Per-feature lock deny-list within the plan; null = inherit the full plan
    featureLocks: jsonb('feature_locks').$type<WorkspaceFeatureLocks>(),
    timezone: varchar('timezone', { length: 50 }).notNull(),
    legalEntityId: uuid('legal_entity_id')
      .notNull()
      .references(() => legalEntities.id, { onDelete: 'restrict' }),
    // One of its legal entity's tax registrations (commerce); required while the legal entity holds any
    registrationId: uuid('registration_id'),
    // The sales area of the site's own legal entity the site supplies the organization's other sites under —
    // sales org, channel and division (SAP's shipping data for plants); needed before the site supplies another
    // legal entity
    internalSupplySalesAreaId: uuid('internal_supply_sales_area_id'),
    pickStrategy: pickStrategyEnum('pick_strategy').notNull().default('FEFO'),
    // Where the site is, in its legal entity's country; a courier collects from it and documents print it
    address: jsonb('address').$type<Address>().notNull(),
    metadata: jsonb('metadata').$type<SiteMetadata>(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('sites_org_code_unique').on(table.organizationId, table.code),
    codeCheck('sites_code_chk', table.code),
    check('sites_address_chk', sql`${table.address} ?& array['countryCode','line1']`),
    index('sites_organization_id_idx').on(table.organizationId),
    index('sites_internal_supply_sales_area_id_idx').on(table.internalSupplySalesAreaId),
    // The internal supply sales area belongs to the site's own legal entity
    foreignKey({
      name: 'sites_internal_supply_sales_area_fk',
      columns: [table.internalSupplySalesAreaId, table.legalEntityId],
      foreignColumns: [salesAreas.id, salesAreas.legalEntityId],
    }).onDelete('restrict'),
    pgPolicy('org_isolation', {
      for: 'all',
      using: sql`organization_id = (select nullif(current_setting('app.org_id', true), '')::uuid)`,
    }),
  ],
);

export type Site = typeof sites.$inferSelect;
export type NewSite = typeof sites.$inferInsert;
