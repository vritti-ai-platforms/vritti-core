import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  bigint,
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
import { commerceSchema } from './commerce-schema';
import { purchaseTypeEnum } from './enums';
import { partyCommunications, partyRelationships } from './parties';
import { paymentTerms } from './payment-terms';
import { suppliers } from './suppliers';
import { organizationIdColumn, purchasingOrganizationIdColumn, purchasingOrgOwnedPolicies } from './workspace-scope';

export const supplierPurchasingOrgs = commerceSchema.table(
  'supplier_purchasing_orgs',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    purchasingOrganizationId: purchasingOrganizationIdColumn().notNull(),
    supplierId: uuid('supplier_id')
      .notNull()
      .references(() => suppliers.id, { onDelete: 'cascade' }),
    // The order currency; new quotations and POs start in it
    currencyCode: varchar('currency_code', { length: 3 }).notNull(),
    // Every currency the purchasing org orders from the supplier in, the default included
    currencyCodes: varchar('currency_codes', { length: 3 }).array().notNull(),
    paymentTermId: uuid('payment_term_id')
      .notNull()
      .references(() => paymentTerms.id, { onDelete: 'restrict' }),
    purchaseType: purchaseTypeEnum('purchase_type').notNull().default('STANDARD'),
    approvalEnabled: boolean('approval_enabled').notNull().default(false),
    approverUserIds: uuid('approver_user_ids').array().notNull().default(sql`'{}'::uuid[]`),
    // In the purchasing organization's currency
    approvalThreshold: bigint('approval_threshold', { mode: 'bigint' }),
    qualityCheckEnabled: boolean('quality_check_enabled').notNull().default(false),
    priceTolerancePct: decimal('price_tolerance_pct', { precision: 5, scale: 2, mode: 'number' }).notNull().default(0),
    qtyTolerancePct: decimal('qty_tolerance_pct', { precision: 5, scale: 2, mode: 'number' }).notNull().default(0),
    // In the purchasing organization's currency
    amountTolerance: bigint('amount_tolerance', { mode: 'bigint' }).notNull().default(0n),
    orderRelationshipId: uuid('order_relationship_id'),
    orderEmailCommunicationId: uuid('order_email_communication_id'),
    orderPhoneCommunicationId: uuid('order_phone_communication_id'),
    incoterms: varchar('incoterms', { length: 3 }),
    incotermsPlace: varchar('incoterms_place', { length: 100 }),
    // In the order currency
    minOrderValue: bigint('min_order_value', { mode: 'bigint' }),
    confirmationRequired: boolean('confirmation_required').notNull().default(false),
    purchasingBlocked: boolean('purchasing_blocked').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_supplier_purchasing_orgs').on(table.supplierId, table.purchasingOrganizationId),
    index('idx_supplier_purchasing_orgs_purchasing_org').on(table.organizationId, table.purchasingOrganizationId),
    foreignKey({
      columns: [table.orderRelationshipId],
      foreignColumns: [partyRelationships.id],
      name: 'fk_supplier_purchasing_orgs_order_relationship',
    }).onDelete('set null'),
    foreignKey({
      columns: [table.orderEmailCommunicationId],
      foreignColumns: [partyCommunications.id],
      name: 'fk_supplier_purchasing_orgs_order_email',
    }).onDelete('set null'),
    foreignKey({
      columns: [table.orderPhoneCommunicationId],
      foreignColumns: [partyCommunications.id],
      name: 'fk_supplier_purchasing_orgs_order_phone',
    }).onDelete('set null'),
    check('supplier_purchasing_orgs_default_currency_chk', sql`${table.currencyCode} = ANY(${table.currencyCodes})`),
    check(
      'supplier_purchasing_orgs_approvers_chk',
      sql`NOT ${table.approvalEnabled} OR cardinality(${table.approverUserIds}) > 0`,
    ),
    check(
      'supplier_purchasing_orgs_tolerances_chk',
      sql`${table.priceTolerancePct} >= 0 AND ${table.qtyTolerancePct} >= 0 AND ${table.amountTolerance} >= 0`,
    ),
    ...purchasingOrgOwnedPolicies(),
  ],
);

export type SupplierPurchasingOrg = typeof supplierPurchasingOrgs.$inferSelect;
export type NewSupplierPurchasingOrg = typeof supplierPurchasingOrgs.$inferInsert;
