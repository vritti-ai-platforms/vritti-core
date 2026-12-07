import { sql } from '@vritti/api-sdk/drizzle-orm';
import { index, jsonb, text, timestamp, unique, uuid, varchar } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { webhookEventStatusEnum } from './enums';
import { logisticsSchema } from './logistics-schema';

// Every update a provider posted to an account's webhook URL, kept as received
export const webhookEvents = logisticsSchema.table(
  'webhook_events',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    accountId: uuid('account_id').notNull(),
    providerCode: varchar('provider_code', { length: 100 }).notNull(),
    // Derived from the payload by the transport: what makes a delivery unique within an organization, since
    // providers may send the same update more than once
    dedupeKey: varchar('dedupe_key', { length: 150 }).notNull(),
    // The provider's status code the update reports
    eventType: varchar('event_type', { length: 100 }).notNull(),
    // The tracking number the update is about, when the payload names one
    awbNumber: varchar('awb_number', { length: 100 }),
    payloadHash: varchar('payload_hash', { length: 64 }).notNull(),
    payload: jsonb('payload').$type<unknown>().notNull(),
    status: webhookEventStatusEnum('status').notNull().default('RECEIVED'),
    error: text('error'),
    receivedAt: timestamp('received_at', { withTimezone: true }).defaultNow().notNull(),
    processedAt: timestamp('processed_at', { withTimezone: true }),
  },
  (table) => [
    // Per organization: RLS only lets a request see its own organization's rows, so a key spanning
    // organizations would collide on rows the dedupe lookup can never find
    unique('uq_webhook_events_org_provider_dedupe').on(table.organizationId, table.providerCode, table.dedupeKey),
    index('idx_webhook_events_account_received').on(table.accountId, table.receivedAt),
    index('idx_webhook_events_awb').on(table.organizationId, table.awbNumber),
    orgIsolationPolicy(),
  ],
);

export type WebhookEvent = typeof webhookEvents.$inferSelect;
export type NewWebhookEvent = typeof webhookEvents.$inferInsert;
