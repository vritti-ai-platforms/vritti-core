import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  boolean,
  check,
  codeCheck,
  integer,
  pgPolicy,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import { coreSchema } from './core-schema';
import { logisticsAccountModeEnum, logisticsPricingBasisEnum } from './enums';
import { organizations } from './organizations';

// One account an organization holds at a logistics provider. The organization keeps one list; which account the
// organization, a legal entity or a site ships with lives on logistics provider assignments
export const logisticsProviderAccounts = coreSchema.table(
  'logistics_provider_accounts',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    // The catalog provider's code in Vritti Cloud (shadowfax, shiprocket, delhivery)
    providerCode: varchar('provider_code', { length: 100 }).notNull(),
    // The name staff tell the provider's accounts apart by
    label: varchar('label', { length: 100 }).notNull(),
    mode: logisticsAccountModeEnum('mode').notNull(),
    // The provider's credential fields as JSON, encrypted
    credentials: text('credentials').notNull(),
    // Encrypted
    webhookSecret: text('webhook_secret'),
    // When the stored credentials last passed the provider's check
    verifiedAt: timestamp('verified_at'),
    // The last segment of the account's webhook URL, typed by staff (a random one is offered). Typing the same code
    // when an account is added again gives the URL the provider already holds. A provider that does not sign its
    // updates is trusted by this alone, so a code that is hard to guess is the organization's to choose
    webhookCode: varchar('webhook_code', { length: 64 }).notNull(),
    // When the first update reached the account's webhook URL — the proof that the URL is registered at the provider
    webhookVerifiedAt: timestamp('webhook_verified_at'),
    // When the latest update arrived, so a webhook that later stops can be noticed
    lastWebhookAt: timestamp('last_webhook_at'),
    // The catalog provider's logos, copied from Vritti Cloud whenever the account is saved, for the order page to show
    logoLightUrl: varchar('logo_light_url', { length: 1000 }),
    logoDarkUrl: varchar('logo_dark_url', { length: 1000 }),
    // How an order of several packages is priced with the account: package by package, or on the combined weight
    pricingBasis: logisticsPricingBasisEnum('pricing_basis').notNull().default('PER_PACKAGE'),
    // Length × width × height in cm, divided by this, gives a package's volumetric weight in kg
    volumetricDivisor: integer('volumetric_divisor').notNull().default(5000),
    // Whether the courier has enabled multi-package shipments on the account
    multiPackageEnabled: boolean('multi_package_enabled').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at')
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_logistics_provider_accounts_org_provider_label').on(
      table.organizationId,
      table.providerCode,
      table.label,
    ),
    // The webhook URL names the account by its code
    unique('uq_logistics_provider_accounts_org_provider_webhook_code').on(
      table.organizationId,
      table.providerCode,
      table.webhookCode,
    ),
    // Lets an assignment carry its account's provider code through one composite key
    unique('uq_logistics_provider_accounts_id_provider').on(table.id, table.providerCode),
    codeCheck('logistics_provider_accounts_provider_code_chk', table.providerCode),
    check('logistics_provider_accounts_volumetric_divisor_chk', sql`${table.volumetricDivisor} > 0`),
    pgPolicy('org_isolation', {
      for: 'all',
      using: sql`organization_id = (select nullif(current_setting('app.org_id', true), '')::uuid)`,
    }),
  ],
);

export type LogisticsProviderAccount = typeof logisticsProviderAccounts.$inferSelect;
export type NewLogisticsProviderAccount = typeof logisticsProviderAccounts.$inferInsert;
