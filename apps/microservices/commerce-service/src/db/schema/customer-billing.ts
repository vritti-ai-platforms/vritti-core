import type { Address } from '@vritti/api-sdk/address';
import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type AnyPgColumn,
  bigint,
  boolean,
  check,
  date,
  decimal,
  index,
  integer,
  jsonb,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import {
  organizationIdColumn,
  scopeFromOwnerPolicies,
  siteDocumentColumns,
  siteDocumentPolicies,
} from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import {
  CustomerBillingDocumentTypeValues,
  customerBillingDocumentTypeEnum,
  customerBillingLineTypeEnum,
  customerBillingPaymentStatusEnum,
  settlementMethodEnum,
} from './enums';
import { type ExchangeRatio, UNIT_EXCHANGE_RATIO } from './exchange-ratio';
import { inventoryItems } from './inventory-items';
import { outboundDeliveries, outboundDeliveryItems } from './outbound-deliveries';
import { parties, partyTaxRegistrations } from './parties';
import { paymentTerms } from './payment-terms';
import { taxClasses } from './tax-classes';
import { taxComponents } from './tax-components';
import { taxGroups } from './tax-groups';
import { taxJurisdictions } from './tax-jurisdictions';
import { uom } from './uom';

export const customerBilling = commerceSchema.table(
  'customer_billing',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    ...siteDocumentColumns(),
    documentType: customerBillingDocumentTypeEnum('document_type').notNull().default('INVOICE'),
    partyId: uuid('party_id')
      .notNull()
      .references(() => parties.id, { onDelete: 'restrict' }),
    outboundDeliveryId: uuid('outbound_delivery_id')
      .notNull()
      .references(() => outboundDeliveries.id, { onDelete: 'restrict' }),
    correctsInvoiceId: uuid('corrects_invoice_id').references((): AnyPgColumn => customerBilling.id, {
      onDelete: 'restrict',
    }),
    invoiceNumber: varchar('invoice_number', { length: 16 }).notNull(),
    invoiceDate: date('invoice_date', { mode: 'string' }).notNull(),
    sellerRegistrationId: uuid('seller_registration_id').references(() => partyTaxRegistrations.id, {
      onDelete: 'restrict',
    }),
    buyerRegistrationId: uuid('buyer_registration_id').references(() => partyTaxRegistrations.id, {
      onDelete: 'restrict',
    }),
    buyerSiteId: uuid('buyer_site_id'),
    buyerLegalEntityId: uuid('buyer_legal_entity_id'),
    placeOfSupplyJurisdictionId: uuid('place_of_supply_jurisdiction_id').references(() => taxJurisdictions.id, {
      onDelete: 'restrict',
    }),
    sellerRegistrationNumber: varchar('seller_registration_number', { length: 50 }),
    sellerLegalName: varchar('seller_legal_name', { length: 255 }).notNull(),
    sellerAddress: jsonb('seller_address').$type<Address>(),
    buyerRegistrationNumber: varchar('buyer_registration_number', { length: 50 }),
    buyerLegalName: varchar('buyer_legal_name', { length: 255 }).notNull(),
    buyerAddress: jsonb('buyer_address').$type<Address>(),
    currencyCode: varchar('currency_code', { length: 3 }).notNull(),
    exchangeRate: jsonb('exchange_ratio').$type<ExchangeRatio>().notNull().default(UNIT_EXCHANGE_RATIO),
    subtotal: bigint('subtotal', { mode: 'bigint' }).notNull(),
    taxAmount: bigint('tax_amount', { mode: 'bigint' }).notNull(),
    totalAmount: bigint('total_amount', { mode: 'bigint' }).notNull(),
    paymentTermId: uuid('payment_term_id').references(() => paymentTerms.id, { onDelete: 'restrict' }),
    dueDate: date('due_date', { mode: 'string' }),
    paymentStatus: customerBillingPaymentStatusEnum('payment_status'),
    eInvoiceRequired: boolean('e_invoice_required').notNull().default(false),
    eInvoiceReference: varchar('e_invoice_reference', { length: 64 }),
    eInvoiceAckNumber: varchar('e_invoice_ack_number', { length: 30 }),
    eInvoiceAckDate: timestamp('e_invoice_ack_date', { withTimezone: true }),
    createdBy: uuid('created_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_customer_billing_seller_registration_number').on(table.sellerRegistrationId, table.invoiceNumber),
    uniqueIndex('uq_customer_billing_site_number')
      .on(table.siteId, table.invoiceNumber)
      .where(sql`${table.sellerRegistrationId} is null`),
    unique('uq_customer_billing_delivery')
      .on(table.documentType, table.outboundDeliveryId, table.correctsInvoiceId)
      .nullsNotDistinct(),
    index('idx_customer_billing_outbound_delivery').on(table.outboundDeliveryId),
    index('idx_customer_billing_party').on(table.partyId),
    index('idx_customer_billing_site_date').on(table.siteId, table.invoiceDate),
    index('idx_customer_billing_buyer_site_date').on(table.buyerSiteId, table.invoiceDate),
    index('idx_customer_billing_buyer_le_date').on(table.buyerLegalEntityId, table.invoiceDate),
    index('idx_customer_billing_corrects').on(table.correctsInvoiceId),
    check(
      'customer_billing_corrects_chk',
      sql`(${table.correctsInvoiceId} is not null) = (${table.documentType} = ${sql.raw(`'${CustomerBillingDocumentTypeValues.CREDIT_NOTE}'`)})`,
    ),
    check(
      'customer_billing_payment_status_chk',
      sql`(${table.paymentStatus} is not null) = (${table.paymentTermId} is not null)`,
    ),
    check(
      'customer_billing_e_invoice_chk',
      sql`(${table.eInvoiceReference} is null) = (${table.eInvoiceAckNumber} is null) and (${table.eInvoiceReference} is null) = (${table.eInvoiceAckDate} is null)`,
    ),
    check(
      'customer_billing_exchange_ratio_chk',
      sql`(${table.exchangeRate}->>'fromUnits')::int > 0 and (${table.exchangeRate}->>'toUnits')::int > 0`,
    ),
    check('customer_billing_total_chk', sql`${table.totalAmount} = ${table.subtotal} + ${table.taxAmount}`),
    check(
      'customer_billing_payment_term_chk',
      sql`(${table.paymentTermId} is null) = (${table.dueDate} is null) and (${table.paymentTermId} is null or ${table.buyerLegalEntityId} <> ${table.legalEntityId})`,
    ),
    check(
      'customer_billing_seller_registration_chk',
      sql`(${table.sellerRegistrationId} is null) = (${table.sellerRegistrationNumber} is null)`,
    ),
    check(
      'customer_billing_buyer_registration_chk',
      sql`(${table.buyerRegistrationId} is null) = (${table.buyerRegistrationNumber} is null)`,
    ),
    check(
      'customer_billing_buyer_site_chk',
      sql`(${table.buyerSiteId} is null) = (${table.buyerLegalEntityId} is null)`,
    ),
    ...siteDocumentPolicies({ readByOwnerSite: table.buyerSiteId, readByOwnerLegalEntity: table.buyerLegalEntityId }),
  ],
);

export type CustomerBilling = typeof customerBilling.$inferSelect;
export type NewCustomerBilling = typeof customerBilling.$inferInsert;

export const customerBillingLines = commerceSchema.table(
  'customer_billing_lines',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    customerBillingId: uuid('customer_billing_id')
      .notNull()
      .references((): AnyPgColumn => customerBilling.id, { onDelete: 'cascade' }),
    lineNumber: integer('line_number').notNull(),
    correctsLineId: uuid('corrects_line_id').references((): AnyPgColumn => customerBillingLines.id, {
      onDelete: 'restrict',
    }),
    lineType: customerBillingLineTypeEnum('line_type').notNull().default('ITEM'),
    outboundDeliveryItemId: uuid('outbound_delivery_item_id').references(() => outboundDeliveryItems.id, {
      onDelete: 'restrict',
    }),
    inventoryItemId: uuid('inventory_item_id').references(() => inventoryItems.id, { onDelete: 'restrict' }),
    itemName: varchar('item_name', { length: 500 }).notNull(),
    itemSku: varchar('item_sku', { length: 200 }),
    commodityCode: varchar('commodity_code', { length: 20 }),
    uomId: uuid('uom_id').references(() => uom.id, { onDelete: 'restrict' }),
    uomSymbol: varchar('uom_symbol', { length: 10 }),
    unitQty: decimal('unit_qty', { precision: 12, scale: 3, mode: 'string' }).notNull(),
    stockQty: decimal('stock_qty', { precision: 12, scale: 3, mode: 'string' }),
    unitPrice: bigint('unit_price', { mode: 'bigint' }).notNull(),
    taxableValue: bigint('taxable_value', { mode: 'bigint' }).notNull(),
    taxAmount: bigint('tax_amount', { mode: 'bigint' }).notNull(),
    lineTotal: bigint('line_total', { mode: 'bigint' }).notNull(),
    taxClassId: uuid('tax_class_id').references(() => taxClasses.id, { onDelete: 'restrict' }),
    taxGroupId: uuid('tax_group_id').references(() => taxGroups.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('uq_customer_billing_lines_invoice_line').on(table.customerBillingId, table.lineNumber),
    index('idx_customer_billing_lines_delivery_item').on(table.outboundDeliveryItemId),
    check(
      'customer_billing_lines_item_chk',
      sql`(${table.lineType}::text = 'ITEM') = (${table.outboundDeliveryItemId} is not null) and (${table.lineType}::text = 'ITEM' or ${table.inventoryItemId} is null)`,
    ),
    check(
      'customer_billing_lines_stock_item_chk',
      sql`(${table.inventoryItemId} is null) = (${table.uomId} is null) and (${table.inventoryItemId} is null) = (${table.uomSymbol} is null) and (${table.inventoryItemId} is null) = (${table.stockQty} is null) and (${table.inventoryItemId} is null) = (${table.taxClassId} is null) and (${table.inventoryItemId} is null) = (${table.taxGroupId} is null)`,
    ),
    index('idx_customer_billing_lines_item').on(table.inventoryItemId),
    index('idx_customer_billing_lines_corrects').on(table.correctsLineId),
    check(
      'customer_billing_lines_qty_chk',
      sql`${table.unitQty} > 0 and (${table.stockQty} is null or ${table.stockQty} > 0)`,
    ),
    check('customer_billing_lines_total_chk', sql`${table.lineTotal} = ${table.taxableValue} + ${table.taxAmount}`),
    ...scopeFromOwnerPolicies({ owner: customerBilling, fk: table.customerBillingId }),
  ],
);

export type CustomerBillingLine = typeof customerBillingLines.$inferSelect;
export type NewCustomerBillingLine = typeof customerBillingLines.$inferInsert;

export const customerBillingLineTaxes = commerceSchema.table(
  'customer_billing_line_taxes',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    customerBillingLineId: uuid('customer_billing_line_id')
      .notNull()
      .references(() => customerBillingLines.id, { onDelete: 'cascade' }),
    taxComponentId: uuid('tax_component_id')
      .notNull()
      .references(() => taxComponents.id, { onDelete: 'restrict' }),
    componentCode: varchar('component_code', { length: 50 }).notNull(),
    componentName: varchar('component_name', { length: 255 }).notNull(),
    rate: decimal('rate', { precision: 7, scale: 4, mode: 'string' }).notNull(),
    taxableValue: bigint('taxable_value', { mode: 'bigint' }).notNull(),
    taxAmount: bigint('tax_amount', { mode: 'bigint' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('uq_customer_billing_line_taxes_line_component').on(table.customerBillingLineId, table.taxComponentId),
    index('idx_customer_billing_line_taxes_component').on(table.taxComponentId),
    ...scopeFromOwnerPolicies({
      owner: customerBilling,
      fk: table.customerBillingLineId,
      through: [{ table: customerBillingLines, fk: (line) => line.customerBillingId }],
    }),
  ],
);

export type CustomerBillingLineTax = typeof customerBillingLineTaxes.$inferSelect;
export type NewCustomerBillingLineTax = typeof customerBillingLineTaxes.$inferInsert;

export const customerBillingPayments = commerceSchema.table(
  'customer_billing_payments',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    customerBillingId: uuid('customer_billing_id')
      .notNull()
      .references(() => customerBilling.id, { onDelete: 'restrict' }),
    amount: bigint('amount', { mode: 'bigint' }).notNull(),
    paymentDate: date('payment_date', { mode: 'string' }).notNull(),
    method: settlementMethodEnum('method').notNull(),
    reference: varchar('reference', { length: 100 }),
    createdBy: uuid('created_by').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_customer_billing_payments_invoice').on(table.customerBillingId),
    check('customer_billing_payments_amount_chk', sql`${table.amount} > 0`),
    ...scopeFromOwnerPolicies({ owner: customerBilling, fk: table.customerBillingId }),
  ],
);

export type CustomerBillingPayment = typeof customerBillingPayments.$inferSelect;
export type NewCustomerBillingPayment = typeof customerBillingPayments.$inferInsert;
