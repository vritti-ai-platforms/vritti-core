import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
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
import { paymentCheckoutModeEnum, paymentGatewayConfigKindEnum } from './enums';
import { paymentsSchema } from './payments-schema';

export const paymentGatewayConfigs = paymentsSchema.table(
  'payment_gateway_configs',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: uuid('organization_id'),
    kind: paymentGatewayConfigKindEnum('kind').notNull(),
    gatewayCode: varchar('gateway_code', { length: 100 }).notNull(),
    keyId: varchar('key_id', { length: 255 }).notNull(),
    credentials: text('credentials').notNull(),
    webhookSecret: text('webhook_secret'),
    gatewayAccountId: varchar('gateway_account_id', { length: 100 }).notNull(),
    platformFeeBps: integer('platform_fee_bps').notNull().default(0),
    logoLightUrl: varchar('logo_light_url', { length: 1000 }),
    logoDarkUrl: varchar('logo_dark_url', { length: 1000 }),
    checkoutMode: paymentCheckoutModeEnum('checkout_mode').notNull().default('HOSTED'),
    verifiedAt: timestamp('verified_at'),
    webhookVerifiedAt: timestamp('webhook_verified_at'),
    lastWebhookAt: timestamp('last_webhook_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at')
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_payment_gateway_configs_org_gateway').on(table.organizationId, table.gatewayCode).nullsNotDistinct(),
    unique('uq_payment_gateway_configs_id_gateway').on(table.id, table.gatewayCode),
    codeCheck('payment_gateway_configs_gateway_code_chk', table.gatewayCode),
    check(
      'payment_gateway_configs_kind_org_chk',
      sql`(${table.kind} = 'PLATFORM' AND ${table.organizationId} IS NULL) OR (${table.kind} = 'ORG' AND ${table.organizationId} IS NOT NULL)`,
    ),
    check(
      'payment_gateway_configs_fee_bps_chk',
      sql`${table.platformFeeBps} >= 0 AND ${table.platformFeeBps} <= 10000`,
    ),
    pgPolicy('org_isolation', {
      for: 'all',
      using: sql`organization_id IS NULL OR organization_id = (select nullif(current_setting('app.org_id', true), '')::uuid)`,
    }),
  ],
);

export type PaymentGatewayConfig = typeof paymentGatewayConfigs.$inferSelect;
export type NewPaymentGatewayConfig = typeof paymentGatewayConfigs.$inferInsert;
