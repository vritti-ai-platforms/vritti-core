import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  boolean,
  foreignKey,
  index,
  pgPolicy,
  timestamp,
  unique,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn } from '@vritti/workspace-scope';
import { paymentGatewayConfigs } from './payment-gateway-configs';
import { paymentsSchema } from './payments-schema';

export const payoutAccounts = paymentsSchema.table(
  'payout_accounts',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    legalEntityId: uuid('legal_entity_id').notNull(),
    paymentGatewayConfigId: uuid('payment_gateway_config_id').notNull(),
    bankAccountId: uuid('bank_account_id').notNull(),
    gatewayCode: varchar('gateway_code', { length: 100 }).notNull(),
    gatewayAccountId: varchar('gateway_account_id', { length: 100 }).notNull(),
    isMainAccount: boolean('is_main_account').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at')
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    foreignKey({
      name: 'payout_accounts_config_gateway_fkey',
      columns: [table.paymentGatewayConfigId, table.gatewayCode],
      foreignColumns: [paymentGatewayConfigs.id, paymentGatewayConfigs.gatewayCode],
    }).onDelete('restrict'),
    unique('uq_payout_accounts_bank_gateway').on(table.bankAccountId, table.gatewayCode),
    unique('uq_payout_accounts_id_le').on(table.id, table.legalEntityId),
    unique('uq_payout_accounts_id_bank').on(table.id, table.bankAccountId),
    unique('uq_payout_accounts_config_account').on(table.paymentGatewayConfigId, table.gatewayAccountId),
    index('idx_payout_accounts_le').on(table.legalEntityId),
    index('idx_payout_accounts_config').on(table.paymentGatewayConfigId),
    index('idx_payout_accounts_bank_account').on(table.bankAccountId),
    pgPolicy('org_isolation', {
      for: 'all',
      using: sql`organization_id = (select nullif(current_setting('app.org_id', true), '')::uuid)`,
    }),
  ],
);

export type PayoutAccount = typeof payoutAccounts.$inferSelect;
export type NewPayoutAccount = typeof payoutAccounts.$inferInsert;
