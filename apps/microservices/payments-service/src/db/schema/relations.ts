import { defineRelations } from '@vritti/api-sdk/drizzle-orm';
import * as schema from './index';

export const relations = defineRelations(schema, (r) => ({
  paymentIntents: {
    allocations: r.many.paymentAllocations(),
    events: r.many.paymentEvents(),
    partRefunds: r.many.paymentPartRefunds(),
  },
  paymentEvents: {
    intent: r.one.paymentIntents({
      from: r.paymentEvents.intentId,
      to: r.paymentIntents.id,
    }),
  },
  paymentPartRefunds: {
    intent: r.one.paymentIntents({
      from: r.paymentPartRefunds.intentId,
      to: r.paymentIntents.id,
    }),
  },
  paymentAllocations: {
    intent: r.one.paymentIntents({
      from: r.paymentAllocations.intentId,
      to: r.paymentIntents.id,
    }),
  },
  paymentGatewayConfigs: {
    payoutAccounts: r.many.payoutAccounts(),
  },
  payoutChannelBankAccounts: {
    payoutChannels: r.many.payoutChannels(),
  },
  payoutChannels: {
    payoutChannelBankAccount: r.one.payoutChannelBankAccounts({
      from: r.payoutChannels.payoutChannelBankAccountId,
      to: r.payoutChannelBankAccounts.id,
    }),
    payoutAccount: r.one.payoutAccounts({
      from: r.payoutChannels.payoutAccountId,
      to: r.payoutAccounts.id,
    }),
  },
  payoutAccounts: {
    payoutChannels: r.many.payoutChannels(),
    paymentGatewayConfig: r.one.paymentGatewayConfigs({
      from: r.payoutAccounts.paymentGatewayConfigId,
      to: r.paymentGatewayConfigs.id,
    }),
  },
}));

// Gives every repository's `query` the columns and relations of its table
declare global {
  interface DrizzleSchema {
    relations: typeof relations;
  }
}
