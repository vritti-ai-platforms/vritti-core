import { sql } from '@vritti/api-sdk/drizzle-orm';
import { bigint, check, index, text, timestamp, uuid, varchar } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, siteDocumentColumns, siteDocumentPolicies } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { orderPaymentMethodEnum } from './enums';
import { orders } from './orders';

export const orderManualPayments = commerceSchema.table(
  'order_manual_payments',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    ...siteDocumentColumns(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    amount: bigint('amount', { mode: 'bigint' }).notNull(),
    currencyCode: varchar('currency_code', { length: 3 }).notNull(),
    method: orderPaymentMethodEnum('method').notNull(),
    reference: varchar('reference', { length: 100 }),
    paidAt: timestamp('paid_at', { withTimezone: true }).notNull(),
    notes: text('notes'),
    createdBy: uuid('created_by').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    check('order_manual_payments_amount_chk', sql`${table.amount} > 0`),
    index('idx_order_manual_payments_order').on(table.organizationId, table.orderId),
    ...siteDocumentPolicies(),
  ],
);

export type OrderManualPayment = typeof orderManualPayments.$inferSelect;
export type NewOrderManualPayment = typeof orderManualPayments.$inferInsert;
