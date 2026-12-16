import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  boolean,
  check,
  codeCheck,
  foreignKey,
  index,
  timestamp,
  unique,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { logisticsSchema } from './logistics-schema';
import { providerAccounts } from './provider-accounts';

export const providerAssignments = logisticsSchema.table(
  'provider_assignments',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    legalEntityId: uuid('legal_entity_id'),
    siteId: uuid('site_id'),
    providerCode: varchar('provider_code', { length: 100 }).notNull(),
    logisticsProviderAccountId: uuid('logistics_provider_account_id'),
    isEnabled: boolean('is_enabled').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at')
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    // Ties the account and its provider code together, so an account in use cannot be removed
    foreignKey({
      name: 'provider_assignments_account_provider_fkey',
      columns: [table.logisticsProviderAccountId, table.providerCode],
      foreignColumns: [providerAccounts.id, providerAccounts.providerCode],
    }).onDelete('restrict'),
    // Groups the organization's own rows as one level through NULLS NOT DISTINCT
    unique('uq_provider_assignments_level_provider')
      .on(table.organizationId, table.legalEntityId, table.siteId, table.providerCode)
      .nullsNotDistinct(),
    check('provider_assignments_level_chk', sql`${table.legalEntityId} IS NULL OR ${table.siteId} IS NULL`),
    check(
      'provider_assignments_enabled_account_chk',
      sql`NOT ${table.isEnabled} OR ${table.logisticsProviderAccountId} IS NOT NULL`,
    ),
    codeCheck('provider_assignments_provider_code_chk', table.providerCode),
    index('idx_provider_assignments_account').on(table.logisticsProviderAccountId),
    index('idx_provider_assignments_le').on(table.legalEntityId),
    index('idx_provider_assignments_site').on(table.siteId),
    orgIsolationPolicy(),
  ],
);

export type ProviderAssignment = typeof providerAssignments.$inferSelect;
export type NewProviderAssignment = typeof providerAssignments.$inferInsert;
