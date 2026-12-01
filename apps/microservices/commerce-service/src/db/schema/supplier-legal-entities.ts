import { sql } from '@vritti/api-sdk/drizzle-orm';
import { boolean, foreignKey, index, timestamp, unique, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import { commerceSchema } from './commerce-schema';
import { supplierPaymentMethodEnum } from './enums';
import { partyBankAccounts } from './parties';
import { paymentTerms } from './payment-terms';
import { suppliers } from './suppliers';
import { legalEntityIdColumn, legalEntityOwnedPolicies, organizationIdColumn } from './workspace-scope';

export const supplierLegalEntities = commerceSchema.table(
  'supplier_legal_entities',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    legalEntityId: legalEntityIdColumn().notNull(),
    supplierId: uuid('supplier_id')
      .notNull()
      .references(() => suppliers.id, { onDelete: 'cascade' }),
    // Terms for the supplier's invoices that follow no PO
    defaultPaymentTermId: uuid('default_payment_term_id')
      .notNull()
      .references(() => paymentTerms.id, { onDelete: 'restrict' }),
    // The supplier's account the LE pays into unless a site names another
    partyBankAccountId: uuid('party_bank_account_id'),
    defaultPaymentMethod: supplierPaymentMethodEnum('default_payment_method'),
    paymentBlocked: boolean('payment_blocked').notNull().default(false),
    postingBlocked: boolean('posting_blocked').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_supplier_legal_entities').on(table.supplierId, table.legalEntityId),
    index('idx_supplier_legal_entities_le').on(table.organizationId, table.legalEntityId),
    foreignKey({
      columns: [table.partyBankAccountId],
      foreignColumns: [partyBankAccounts.id],
      name: 'fk_supplier_legal_entities_bank_account',
    }).onDelete('set null'),
    ...legalEntityOwnedPolicies({ orgInserts: true }),
  ],
);

export type SupplierLegalEntity = typeof supplierLegalEntities.$inferSelect;
export type NewSupplierLegalEntity = typeof supplierLegalEntities.$inferInsert;
