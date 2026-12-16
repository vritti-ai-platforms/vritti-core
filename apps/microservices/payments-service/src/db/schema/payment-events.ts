import { sql } from '@vritti/api-sdk/drizzle-orm';
import { index, jsonb, timestamp, uuid, varchar } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { paymentEventStatusEnum } from './enums';
import { paymentIntents } from './payment-intents';
import { paymentsSchema } from './payments-schema';

// Holds the outbox of intent events, written with the state change: PENDING until published to JetStream, then ACKED with acked_at as the publish time
export const paymentEvents = paymentsSchema.table(
  'payment_events',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    intentId: uuid('intent_id')
      .notNull()
      .references(() => paymentIntents.id, { onDelete: 'cascade' }),
    type: varchar('type', { length: 100 }).notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    status: paymentEventStatusEnum('status').notNull().default('PENDING'),
    ackedAt: timestamp('acked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_payment_events_pending').on(table.organizationId, table.status, table.createdAt),
    index('idx_payment_events_intent').on(table.intentId),
    orgIsolationPolicy(),
  ],
);

export type PaymentEvent = typeof paymentEvents.$inferSelect;
export type NewPaymentEvent = typeof paymentEvents.$inferInsert;
