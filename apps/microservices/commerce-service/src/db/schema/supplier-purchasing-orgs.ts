import { type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type AnyPgColumn,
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
import {
  organizationIdColumn,
  purchasingOrganizationIdColumn,
  purchasingOrgOwnedPolicies,
  readPurchasingOrgIds,
} from './workspace-scope';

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
    // In minor units of the record's currency_code
    approvalThreshold: bigint('approval_threshold', { mode: 'bigint' }),
    qualityCheckEnabled: boolean('quality_check_enabled').notNull().default(false),
    priceTolerancePct: decimal('price_tolerance_pct', { precision: 5, scale: 2, mode: 'number' }).notNull().default(0),
    qtyTolerancePct: decimal('qty_tolerance_pct', { precision: 5, scale: 2, mode: 'number' }).notNull().default(0),
    // In minor units of the record's currency_code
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
    ...purchasingOrgOwnedPolicies({ orgInserts: true }),
  ],
);

export type SupplierPurchasingOrg = typeof supplierPurchasingOrgs.$inferSelect;
export type NewSupplierPurchasingOrg = typeof supplierPurchasingOrgs.$inferInsert;

// One field of a supplier's record in the purchasing org the workspace buys in — its own in a purchasing-org workspace, a
// site's standard one first in a site or LE workspace — or NULL when the supplier has none there
export function supplierPurchasingOrgField<T>(column: AnyPgColumn, supplierId: AnyPgColumn): SQL<T> {
  return sql<T>`(
    SELECT ${column} FROM ${supplierPurchasingOrgs}
    WHERE ${supplierPurchasingOrgs.supplierId} = ${supplierId}
    ORDER BY array_position(${readPurchasingOrgIds()}, ${supplierPurchasingOrgs.purchasingOrganizationId}) NULLS LAST,
      ${supplierPurchasingOrgs.purchasingOrganizationId}
    LIMIT 1
  )`;
}

// The purchasing orgs the workspace reads that the supplier is extended to
export function supplierPurchasingOrgIds(supplierId: AnyPgColumn): SQL<string[]> {
  return sql<string[]>`array(
    SELECT ${supplierPurchasingOrgs.purchasingOrganizationId}::text FROM ${supplierPurchasingOrgs}
    WHERE ${supplierPurchasingOrgs.supplierId} = ${supplierId}
    ORDER BY ${supplierPurchasingOrgs.purchasingOrganizationId}
  )`;
}

// Whether the supplier is extended to any of the given purchasing orgs
export function supplierExtendedToAnyOf(supplierId: AnyPgColumn, purchasingOrgIds: string[]): SQL {
  return sql`exists (
    SELECT 1 FROM ${supplierPurchasingOrgs}
    WHERE ${supplierPurchasingOrgs.supplierId} = ${supplierId}
      AND ${supplierPurchasingOrgs.purchasingOrganizationId} = ANY(${purchasingOrgIds}::uuid[])
  )`;
}
