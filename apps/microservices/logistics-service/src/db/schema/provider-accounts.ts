import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  boolean,
  check,
  codeCheck,
  integer,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { logisticsAccountModeEnum, logisticsPricingBasisEnum } from './enums';
import { logisticsSchema } from './logistics-schema';

export const providerAccounts = logisticsSchema.table(
  'provider_accounts',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    providerCode: varchar('provider_code', { length: 100 }).notNull(),
    label: varchar('label', { length: 100 }).notNull(),
    mode: logisticsAccountModeEnum('mode').notNull(),
    credentials: text('credentials').notNull(),
    webhookSecret: text('webhook_secret'),
    verifiedAt: timestamp('verified_at'),
    webhookCode: varchar('webhook_code', { length: 64 }).notNull(),
    webhookVerifiedAt: timestamp('webhook_verified_at'),
    lastWebhookAt: timestamp('last_webhook_at'),
    logoLightUrl: varchar('logo_light_url', { length: 1000 }),
    logoDarkUrl: varchar('logo_dark_url', { length: 1000 }),
    pricingBasis: logisticsPricingBasisEnum('pricing_basis').notNull().default('PER_PACKAGE'),
    volumetricDivisor: integer('volumetric_divisor').notNull().default(5000),
    multiPackageEnabled: boolean('multi_package_enabled').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at')
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_provider_accounts_org_provider_label').on(table.organizationId, table.providerCode, table.label),
    unique('uq_provider_accounts_org_provider_webhook_code').on(
      table.organizationId,
      table.providerCode,
      table.webhookCode,
    ),
    // Lets an assignment carry its account's provider code through one composite key
    unique('uq_provider_accounts_id_provider').on(table.id, table.providerCode),
    codeCheck('provider_accounts_provider_code_chk', table.providerCode),
    check('provider_accounts_volumetric_divisor_chk', sql`${table.volumetricDivisor} > 0`),
    orgIsolationPolicy(),
  ],
);

export type ProviderAccount = typeof providerAccounts.$inferSelect;
export type NewProviderAccount = typeof providerAccounts.$inferInsert;
