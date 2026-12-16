import { sql } from '@vritti/api-sdk/drizzle-orm';
import { check, index, pgPolicy, timestamp, unique, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn } from '@vritti/workspace-scope';
import { paymentChannelTypeEnum } from './enums';
import { paymentsSchema } from './payments-schema';

export const payoutChannelBankAccounts = paymentsSchema.table(
  'payout_channel_bank_accounts',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    bankAccountId: uuid('bank_account_id').notNull(),
    legalEntityId: uuid('legal_entity_id').notNull(),
    siteId: uuid('site_id'),
    appId: uuid('app_id'),
    channel: paymentChannelTypeEnum('channel'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at')
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_payout_channel_bank_accounts_id_bank').on(table.id, table.bankAccountId),
    unique('uq_payout_channel_bank_accounts_scope')
      .on(table.legalEntityId, table.siteId, table.appId, table.channel)
      .nullsNotDistinct(),
    check('payout_channel_bank_accounts_app_channel_chk', sql`${table.appId} IS NULL OR ${table.channel} = 'APP'`),
    index('idx_payout_channel_bank_accounts_le').on(table.legalEntityId),
    index('idx_payout_channel_bank_accounts_bank_account').on(table.bankAccountId),
    pgPolicy('org_isolation', {
      for: 'all',
      using: sql`organization_id = (select nullif(current_setting('app.org_id', true), '')::uuid)`,
    }),
  ],
);

export type PayoutChannelBankAccount = typeof payoutChannelBankAccounts.$inferSelect;
export type NewPayoutChannelBankAccount = typeof payoutChannelBankAccounts.$inferInsert;
