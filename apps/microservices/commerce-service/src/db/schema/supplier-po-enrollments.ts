import { and, eq, exists, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type AnyPgColumn,
  bigint,
  boolean,
  check,
  decimal,
  foreignKey,
  index,
  QueryBuilder,
  timestamp,
  unique,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import {
  currentPurchasingOrgId,
  organizationIdColumn,
  purchasingOrganizationIdColumn,
  purchasingOrgOwnedPolicies,
  readPurchasingOrgIds,
} from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import {
  partyCommunicationChannelEnum,
  purchaseConfirmationEnum,
  purchaseInvoiceMatchingEnum,
  purchaseInvoicingEnum,
  purchaseOrderingEnum,
} from './enums';
import { paymentTerms } from './payment-terms';
import { suppliers } from './suppliers';

export const supplierPoEnrollments = commerceSchema.table(
  'supplier_po_enrollments',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    purchasingOrganizationId: purchasingOrganizationIdColumn().notNull(),
    supplierId: uuid('supplier_id')
      .notNull()
      .references(() => suppliers.id, { onDelete: 'cascade' }),
    // The supplier's party, whose addresses, contacts and communications the order picks come from
    supplierPartyId: uuid('supplier_party_id').notNull(),
    // The order currency; new quotations and POs start in it
    currencyCode: varchar('currency_code', { length: 3 }).notNull(),
    // Every currency the purchasing org orders from the supplier in, the default included
    currencyCodes: varchar('currency_codes', { length: 3 }).array().notNull(),
    paymentTermId: uuid('payment_term_id')
      .notNull()
      .references(() => paymentTerms.id, { onDelete: 'restrict' }),
    confirmation: purchaseConfirmationEnum('confirmation').notNull().default('NONE'),
    invoicing: purchaseInvoicingEnum('invoicing').notNull().default('SUPPLIER_INVOICE'),
    invoiceMatching: purchaseInvoiceMatchingEnum('invoice_matching').notNull().default('GOODS_RECEIPT'),
    underDeliveryTolerancePct: decimal('under_delivery_tolerance_pct', { precision: 5, scale: 2, mode: 'number' })
      .notNull()
      .default(0),
    overDeliveryTolerancePct: decimal('over_delivery_tolerance_pct', { precision: 5, scale: 2, mode: 'number' })
      .notNull()
      .default(0),
    unlimitedOverDelivery: boolean('unlimited_over_delivery').notNull().default(false),
    ordering: purchaseOrderingEnum('ordering').notNull().default('ORDER_REQUIRED'),
    approvalEnabled: boolean('approval_enabled').notNull().default(false),
    approverUserIds: uuid('approver_user_ids').array().notNull().default(sql`'{}'::uuid[]`),
    // In minor units of the record's currency_code
    approvalThreshold: bigint('approval_threshold', { mode: 'bigint' }),
    qualityCheckEnabled: boolean('quality_check_enabled').notNull().default(false),
    priceTolerancePct: decimal('price_tolerance_pct', { precision: 5, scale: 2, mode: 'number' }).notNull().default(0),
    estimatedPriceTolerancePct: decimal('estimated_price_tolerance_pct', { precision: 5, scale: 2, mode: 'number' }),
    qtyTolerancePct: decimal('qty_tolerance_pct', { precision: 5, scale: 2, mode: 'number' }).notNull().default(0),
    // In minor units of the record's currency_code
    amountTolerance: bigint('amount_tolerance', { mode: 'bigint' }).notNull().default(0n),
    // Who and where the purchasing org orders through: one of the supplier company's addresses, one of its contacts (the
    // person the link is to), and an email and a phone of the company or of that person, each with its owner
    orderAddressId: uuid('order_address_id'),
    orderRelationshipId: uuid('order_relationship_id'),
    orderPersonPartyId: uuid('order_person_party_id'),
    orderEmailCommunicationId: uuid('order_email_communication_id'),
    orderEmailPartyId: uuid('order_email_party_id'),
    orderEmailChannel: partyCommunicationChannelEnum('order_email_channel').notNull().default('EMAIL'),
    orderPhoneCommunicationId: uuid('order_phone_communication_id'),
    orderPhonePartyId: uuid('order_phone_party_id'),
    orderPhoneChannel: partyCommunicationChannelEnum('order_phone_channel').notNull().default('PHONE'),
    incoterms: varchar('incoterms', { length: 3 }),
    incotermsPlace: varchar('incoterms_place', { length: 100 }),
    // In the order currency
    minOrderValue: bigint('min_order_value', { mode: 'bigint' }),
    purchasingBlocked: boolean('purchasing_blocked').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_supplier_po_enrollments').on(table.supplierId, table.purchasingOrganizationId),
    index('idx_supplier_po_enrollments_purchasing_org').on(table.organizationId, table.purchasingOrganizationId),
    foreignKey({
      columns: [table.supplierId, table.supplierPartyId],
      foreignColumns: [suppliers.id, suppliers.partyId],
      name: 'fk_supplier_po_enrollments_supplier_party',
    }).onDelete('cascade'),
    check(
      'supplier_po_enrollments_controls_chk',
      sql`${table.ordering}::text = 'ORDER_REQUIRED' or ${table.confirmation}::text = 'NONE'`,
    ),
    check('supplier_po_enrollments_default_currency_chk', sql`${table.currencyCode} = ANY(${table.currencyCodes})`),
    check(
      'supplier_po_enrollments_approvers_chk',
      sql`NOT ${table.approvalEnabled} OR cardinality(${table.approverUserIds}) > 0`,
    ),
    check(
      'supplier_po_enrollments_tolerances_chk',
      sql`${table.priceTolerancePct} >= 0 AND ${table.qtyTolerancePct} >= 0 AND ${table.amountTolerance} >= 0`,
    ),
    check(
      'supplier_po_enrollments_delivery_tolerances_chk',
      sql`${table.underDeliveryTolerancePct} BETWEEN 0 AND 100 AND ${table.overDeliveryTolerancePct} >= 0`,
    ),
    check(
      'supplier_po_enrollments_estimated_tolerance_chk',
      sql`${table.estimatedPriceTolerancePct} IS NULL OR ${table.estimatedPriceTolerancePct} >= 0`,
    ),
    check(
      'supplier_po_enrollments_order_picks_chk',
      sql`(${table.orderRelationshipId} IS NULL) = (${table.orderPersonPartyId} IS NULL)
        AND (${table.orderEmailCommunicationId} IS NULL) = (${table.orderEmailPartyId} IS NULL)
        AND (${table.orderPhoneCommunicationId} IS NULL) = (${table.orderPhonePartyId} IS NULL)`,
    ),
    check(
      'supplier_po_enrollments_order_owners_chk',
      sql`(${table.orderEmailPartyId} IS NULL OR ${table.orderEmailPartyId} = ${table.supplierPartyId} OR ${table.orderEmailPartyId} = ${table.orderPersonPartyId})
        AND (${table.orderPhonePartyId} IS NULL OR ${table.orderPhonePartyId} = ${table.supplierPartyId} OR ${table.orderPhonePartyId} = ${table.orderPersonPartyId})`,
    ),
    check(
      'supplier_po_enrollments_order_channels_chk',
      sql`${table.orderEmailChannel} = 'EMAIL' AND ${table.orderPhoneChannel} = 'PHONE'`,
    ),
    ...purchasingOrgOwnedPolicies({ orgWrites: true }),
  ],
);

export type SupplierPoEnrollment = typeof supplierPoEnrollments.$inferSelect;
export type NewSupplierPoEnrollment = typeof supplierPoEnrollments.$inferInsert;

export const supplierPoEnrollmentSiteTerms = commerceSchema.table(
  'supplier_po_enrollment_site_terms',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    purchasingOrganizationId: purchasingOrganizationIdColumn().notNull(),
    supplierPoEnrollmentId: uuid('supplier_po_enrollment_id')
      .notNull()
      .references(() => supplierPoEnrollments.id, { onDelete: 'cascade' }),
    receivingSiteId: uuid('receiving_site_id').notNull(),
    paymentTermId: uuid('payment_term_id')
      .notNull()
      .references(() => paymentTerms.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_supplier_po_enrollment_site_terms').on(table.supplierPoEnrollmentId, table.receivingSiteId),
    index('idx_supplier_po_enrollment_site_terms_term').on(table.paymentTermId),
    ...purchasingOrgOwnedPolicies(),
  ],
);

export type SupplierPoEnrollmentSiteTerm = typeof supplierPoEnrollmentSiteTerms.$inferSelect;
export type NewSupplierPoEnrollmentSiteTerm = typeof supplierPoEnrollmentSiteTerms.$inferInsert;

// Active only while active in the organization and the purchasing org; blocked when either blocks
export const supplierPoEnrollmentActive = sql<boolean>`(${suppliers.isActive} AND ${supplierPoEnrollments.isActive})`;

export const supplierPoEnrollmentPurchasingBlocked = sql<boolean>`(${suppliers.purchasingBlocked} OR ${supplierPoEnrollments.purchasingBlocked})`;

// One field of a supplier's record in a purchasing org — the one named, else a purchasing-org workspace's own — or NULL
// when none is named or the supplier has no record there
export function supplierPoEnrollmentField<T>(
  column: AnyPgColumn,
  supplierId: AnyPgColumn,
  purchasingOrgId: string | null,
): SQL<T> {
  return sql<T>`(
    SELECT ${column} FROM ${supplierPoEnrollments}
    WHERE ${supplierPoEnrollments.supplierId} = ${supplierId}
      AND ${supplierPoEnrollments.purchasingOrganizationId} = coalesce(${purchasingOrgId}::uuid, ${currentPurchasingOrgId()})
  )`;
}

// The purchasing orgs the workspace reads that the supplier is enrolled in
export function supplierPoEnrollmentIds(supplierId: AnyPgColumn): SQL<string[]> {
  return sql<string[]>`array(
    SELECT ${supplierPoEnrollments.purchasingOrganizationId}::text FROM ${supplierPoEnrollments}
    WHERE ${supplierPoEnrollments.supplierId} = ${supplierId}
    ORDER BY ${supplierPoEnrollments.purchasingOrganizationId}
  )`;
}

// Whether the supplier is enrolled in any of the given purchasing orgs
export function supplierEnrolledInAnyOf(supplierId: AnyPgColumn, purchasingOrgIds: string[]): SQL {
  return sql`exists (
    SELECT 1 FROM ${supplierPoEnrollments}
    WHERE ${supplierPoEnrollments.supplierId} = ${supplierId}
      AND ${supplierPoEnrollments.purchasingOrganizationId} = ANY(${purchasingOrgIds}::uuid[])
  )`;
}

// Whether a purchasing org serving the request's site can buy from the supplier: an active, unblocked enrollment
export function orderableAtRequestSite(supplierId: AnyPgColumn): SQL {
  return exists(
    new QueryBuilder()
      .select({ one: sql`1` })
      .from(supplierPoEnrollments)
      .where(
        and(
          eq(supplierPoEnrollments.supplierId, supplierId),
          sql`${supplierPoEnrollments.purchasingOrganizationId} = any(${readPurchasingOrgIds()})`,
          eq(supplierPoEnrollments.isActive, true),
          eq(supplierPoEnrollments.purchasingBlocked, false),
        ),
      ),
  );
}
