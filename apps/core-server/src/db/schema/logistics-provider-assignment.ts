import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  boolean,
  check,
  codeCheck,
  foreignKey,
  index,
  pgPolicy,
  timestamp,
  unique,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import { coreSchema } from './core-schema';
import { legalEntities } from './legal-entity';
import { logisticsProviderAccounts } from './logistics-provider-account';
import { organizations } from './organizations';
import { sites } from './site';

// What one level says about one logistics provider: the account it ships with, or that the provider is off there.
// The level is the organization (no legal entity, no site), a legal entity or a site; a site without a row follows
// its legal entity, and a legal entity without one follows the organization
export const logisticsProviderAssignments = coreSchema.table(
  'logistics_provider_assignments',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    legalEntityId: uuid('legal_entity_id').references(() => legalEntities.id, { onDelete: 'cascade' }),
    // A site's row names the site only; its legal entity is read from the site, so a moved site needs no rewrite
    siteId: uuid('site_id').references(() => sites.id, { onDelete: 'cascade' }),
    providerCode: varchar('provider_code', { length: 100 }).notNull(),
    logisticsProviderAccountId: uuid('logistics_provider_account_id'),
    // False switches the provider off at this level and below, whatever a wider level says
    isEnabled: boolean('is_enabled').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at')
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    // The account, and its provider code with it; an account in use cannot be removed
    foreignKey({
      name: 'logistics_provider_assignments_account_provider_fkey',
      columns: [table.logisticsProviderAccountId, table.providerCode],
      foreignColumns: [logisticsProviderAccounts.id, logisticsProviderAccounts.providerCode],
    }).onDelete('restrict'),
    // One row per level per provider; NULLS NOT DISTINCT makes the organization's own rows one group
    unique('uq_logistics_provider_assignments_level_provider')
      .on(table.organizationId, table.legalEntityId, table.siteId, table.providerCode)
      .nullsNotDistinct(),
    check('logistics_provider_assignments_level_chk', sql`${table.legalEntityId} IS NULL OR ${table.siteId} IS NULL`),
    // A provider that is on ships with an account; one that is off needs none
    check(
      'logistics_provider_assignments_enabled_account_chk',
      sql`NOT ${table.isEnabled} OR ${table.logisticsProviderAccountId} IS NOT NULL`,
    ),
    codeCheck('logistics_provider_assignments_provider_code_chk', table.providerCode),
    index('idx_logistics_provider_assignments_account').on(table.logisticsProviderAccountId),
    index('idx_logistics_provider_assignments_le').on(table.legalEntityId),
    index('idx_logistics_provider_assignments_site').on(table.siteId),
    pgPolicy('org_isolation', {
      for: 'all',
      using: sql`organization_id = (select nullif(current_setting('app.org_id', true), '')::uuid)`,
    }),
  ],
);

export type LogisticsProviderAssignment = typeof logisticsProviderAssignments.$inferSelect;
export type NewLogisticsProviderAssignment = typeof logisticsProviderAssignments.$inferInsert;
