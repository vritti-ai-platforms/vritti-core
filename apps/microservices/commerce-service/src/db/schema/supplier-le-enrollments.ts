import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  boolean,
  check,
  decimal,
  foreignKey,
  index,
  timestamp,
  unique,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import { legalEntityIdColumn, legalEntityOwnedPolicies, organizationIdColumn } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { partyBankAccounts } from './parties';
import { paymentTerms } from './payment-terms';
import { suppliers } from './suppliers';

export const supplierLeEnrollments = commerceSchema.table(
  'supplier_le_enrollments',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    legalEntityId: legalEntityIdColumn().notNull(),
    supplierId: uuid('supplier_id')
      .notNull()
      .references(() => suppliers.id, { onDelete: 'cascade' }),
    defaultPaymentTermId: uuid('default_payment_term_id')
      .notNull()
      .references(() => paymentTerms.id, { onDelete: 'restrict' }),
    preferredBankAccountId: uuid('preferred_bank_account_id'),
    preferredPaymentMethod: varchar('preferred_payment_method', { length: 30 }),
    paymentBlocked: boolean('payment_blocked').notNull().default(false),
    postingBlocked: boolean('posting_blocked').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    transferMarkupPercent: decimal('transfer_markup_percent', { precision: 5, scale: 2, mode: 'string' })
      .notNull()
      .default('0'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_supplier_le_enrollments').on(table.supplierId, table.legalEntityId),
    index('idx_supplier_le_enrollments_le').on(table.organizationId, table.legalEntityId),
    foreignKey({
      columns: [table.preferredBankAccountId],
      foreignColumns: [partyBankAccounts.id],
      name: 'fk_supplier_le_enrollments_preferred_bank_account',
    }).onDelete('set null'),
    check(
      'supplier_le_enrollments_preferred_payment_chk',
      sql`${table.preferredPaymentMethod} IS NULL OR ${table.preferredBankAccountId} IS NOT NULL`,
    ),
    check('supplier_le_enrollments_transfer_markup_chk', sql`${table.transferMarkupPercent} >= 0`),
    ...legalEntityOwnedPolicies({ orgWrites: true }),
  ],
);

export type SupplierLeEnrollment = typeof supplierLeEnrollments.$inferSelect;
export type NewSupplierLeEnrollment = typeof supplierLeEnrollments.$inferInsert;

// Active only while active in the organization and the legal entity; blocked when either blocks
export const supplierLeEnrollmentActive = sql<boolean>`(${suppliers.isActive} AND ${supplierLeEnrollments.isActive})`;

export const supplierLeEnrollmentPostingBlocked = sql<boolean>`(${suppliers.postingBlocked} OR ${supplierLeEnrollments.postingBlocked})`;

// Payments held by the legal entity, or by the organization's posting block since a payment is a posting
export const supplierLeEnrollmentPaymentBlocked = sql<boolean>`(${suppliers.postingBlocked} OR ${supplierLeEnrollments.paymentBlocked})`;
