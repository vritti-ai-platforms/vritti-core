import { sql } from '@vritti/api-sdk/drizzle-orm';
import { foreignKey, index, pgPolicy, timestamp, unique, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn } from '@vritti/workspace-scope';
import { paymentsSchema } from './payments-schema';
import { payoutAccounts } from './payout-accounts';
import { payoutChannelBankAccounts } from './payout-channel-bank-accounts';

export const payoutChannels = paymentsSchema.table(
  'payout_channels',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    payoutChannelBankAccountId: uuid('payout_channel_bank_account_id').notNull(),
    payoutAccountId: uuid('payout_account_id').notNull(),
    bankAccountId: uuid('bank_account_id').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    foreignKey({
      name: 'payout_channels_channel_bank_fkey',
      columns: [table.payoutChannelBankAccountId, table.bankAccountId],
      foreignColumns: [payoutChannelBankAccounts.id, payoutChannelBankAccounts.bankAccountId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'payout_channels_account_bank_fkey',
      columns: [table.payoutAccountId, table.bankAccountId],
      foreignColumns: [payoutAccounts.id, payoutAccounts.bankAccountId],
    }).onDelete('restrict'),
    unique('uq_payout_channels_channel_account').on(table.payoutChannelBankAccountId, table.payoutAccountId),
    index('idx_payout_channels_account').on(table.payoutAccountId),
    pgPolicy('org_isolation', {
      for: 'all',
      using: sql`organization_id = (select nullif(current_setting('app.org_id', true), '')::uuid)`,
    }),
  ],
);

export type PayoutChannel = typeof payoutChannels.$inferSelect;
export type NewPayoutChannel = typeof payoutChannels.$inferInsert;
