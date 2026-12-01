import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  boolean,
  check,
  index,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import { commerceSchema } from './commerce-schema';
import { PurchaseStatusValues, purchaseStatusEnum } from './enums';
import { purchasingGroups } from './purchasing-groups';
import { organizationIdColumn, purchasingOrganizationIdColumn, purchasingOrgOwnedPolicies } from './workspace-scope';

export const purchases = commerceSchema.table(
  'purchases',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    purchasingOrganizationId: purchasingOrganizationIdColumn().notNull(),
    purchasingGroupId: uuid('purchasing_group_id').references(() => purchasingGroups.id, { onDelete: 'restrict' }),
    purchaseNumber: varchar('purchase_number', { length: 50 }).notNull(),
    quotationsRequired: boolean('quotations_required').notNull().default(false),
    minQuotations: smallint('min_quotations').notNull().default(1),
    status: purchaseStatusEnum('status').notNull().default('OPEN'),
    notes: text('notes'),
    receivingClosedAt: timestamp('receiving_closed_at', { withTimezone: true }),
    closeReason: text('close_reason'),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    cancelReason: text('cancel_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_purchases_org_purchase_number').on(table.organizationId, table.purchaseNumber),
    index('idx_purchases_purchasing_org').on(table.organizationId, table.purchasingOrganizationId),
    index('idx_purchases_purchasing_group').on(table.purchasingGroupId),
    index('idx_purchases_status').on(table.organizationId, table.status),
    index('idx_purchases_purchasing_org_open')
      .on(table.organizationId, table.purchasingOrganizationId)
      .where(
        sql`${table.status} = ${sql.raw(`'${PurchaseStatusValues.OPEN}'`)} and ${table.receivingClosedAt} is null`,
      ),
    check('purchases_min_quotations_chk', sql`${table.minQuotations} > 0`),
    check(
      'purchases_closed_chk',
      sql`${table.status}::text <> ${sql.raw(`'${PurchaseStatusValues.CLOSED}'`)} or ${table.receivingClosedAt} is not null`,
    ),
    ...purchasingOrgOwnedPolicies({ purchasingGroups: true, servedUpdates: true }),
  ],
);

export type Purchase = typeof purchases.$inferSelect;
export type NewPurchase = typeof purchases.$inferInsert;
