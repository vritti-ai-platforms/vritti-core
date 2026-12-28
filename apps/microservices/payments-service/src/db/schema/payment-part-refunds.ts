import { sql } from '@vritti/api-sdk/drizzle-orm';
import { bigint, check, index, text, timestamp, unique, uuid, varchar } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { paymentPartRefundStatusEnum } from './enums';
import { paymentIntents } from './payment-intents';
import { paymentsSchema } from './payments-schema';

// Holds the refunds of part of a payment: what the payment was for came to less, and the rest of it stays paid
export const paymentPartRefunds = paymentsSchema.table(
  'payment_part_refunds',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    intentId: uuid('intent_id')
      .notNull()
      .references(() => paymentIntents.id, { onDelete: 'cascade' }),
    referenceId: varchar('reference_id', { length: 200 }).notNull(),
    amount: bigint('amount', { mode: 'bigint' }).notNull(),
    status: paymentPartRefundStatusEnum('status').notNull().default('PENDING'),
    merchantRefundId: varchar('merchant_refund_id', { length: 40 }).notNull(),
    providerRefundId: varchar('provider_refund_id', { length: 100 }),
    failureMessage: text('failure_message'),
    refundedAt: timestamp('refunded_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_payment_part_refunds_intent_reference').on(table.intentId, table.referenceId),
    index('idx_payment_part_refunds_org_status').on(table.organizationId, table.status),
    check('payment_part_refunds_amount_chk', sql`${table.amount} > 0`),
    orgIsolationPolicy(),
  ],
);

export type PaymentPartRefund = typeof paymentPartRefunds.$inferSelect;
export type NewPaymentPartRefund = typeof paymentPartRefunds.$inferInsert;
