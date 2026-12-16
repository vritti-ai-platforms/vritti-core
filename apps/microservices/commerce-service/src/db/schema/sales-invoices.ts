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
  SalesInvoiceDocumentTypeValues,
  salesInvoiceDocumentTypeEnum,
  salesInvoicePaymentStatusEnum,
  salesInvoiceSourceTypeEnum,
  settlementMethodEnum,
} from './enums';
import { inventoryItems } from './inventory-items';
import { partyTaxRegistrations } from './parties';
import { paymentTerms } from './payment-terms';
import { stockTransferItems } from './stock-transfer-items';
import { taxClasses } from './tax-classes';
import { taxComponents } from './tax-components';
import { taxGroups } from './tax-groups';
import { taxJurisdictions } from './tax-jurisdictions';
import { uom } from './uom';

export const salesInvoices = commerceSchema.table(
  'sales_invoices',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    ...siteDocumentColumns(),
    documentType: salesInvoiceDocumentTypeEnum('document_type').notNull().default('INVOICE'),
    sourceType: salesInvoiceSourceTypeEnum('source_type').notNull(),
    sourceId: uuid('source_id').notNull(),
    correctsInvoiceId: uuid('corrects_invoice_id').references((): AnyPgColumn => salesInvoices.id, {
      onDelete: 'restrict',
    }),
    invoiceNumber: varchar('invoice_number', { length: 16 }).notNull(),
    invoiceDate: date('invoice_date', { mode: 'string' }).notNull(),
    sellerRegistrationId: uuid('seller_registration_id')
      .notNull()
      .references(() => partyTaxRegistrations.id, { onDelete: 'restrict' }),
    buyerRegistrationId: uuid('buyer_registration_id')
      .notNull()
      .references(() => partyTaxRegistrations.id, { onDelete: 'restrict' }),
    buyerSiteId: uuid('buyer_site_id').notNull(),
    buyerLegalEntityId: uuid('buyer_legal_entity_id').notNull(),
    placeOfSupplyJurisdictionId: uuid('place_of_supply_jurisdiction_id').references(() => taxJurisdictions.id, {
      onDelete: 'restrict',
    }),
    sellerRegistrationNumber: varchar('seller_registration_number', { length: 50 }).notNull(),
    sellerLegalName: varchar('seller_legal_name', { length: 255 }).notNull(),
    sellerAddress: jsonb('seller_address').$type<Address>(),
    buyerRegistrationNumber: varchar('buyer_registration_number', { length: 50 }).notNull(),
    buyerLegalName: varchar('buyer_legal_name', { length: 255 }).notNull(),
    buyerAddress: jsonb('buyer_address').$type<Address>(),
    currencyCode: varchar('currency_code', { length: 3 }).notNull(),
    subtotal: bigint('subtotal', { mode: 'bigint' }).notNull(),
    taxAmount: bigint('tax_amount', { mode: 'bigint' }).notNull(),
    totalAmount: bigint('total_amount', { mode: 'bigint' }).notNull(),
    paymentTermId: uuid('payment_term_id').references(() => paymentTerms.id, { onDelete: 'restrict' }),
    dueDate: date('due_date', { mode: 'string' }),
    paymentStatus: salesInvoicePaymentStatusEnum('payment_status'),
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
    unique('uq_sales_invoices_seller_registration_number').on(table.sellerRegistrationId, table.invoiceNumber),
    unique('uq_sales_invoices_source')
      .on(table.documentType, table.sourceType, table.sourceId, table.correctsInvoiceId)
      .nullsNotDistinct(),
    index('idx_sales_invoices_site_date').on(table.siteId, table.invoiceDate),
    index('idx_sales_invoices_buyer_site_date').on(table.buyerSiteId, table.invoiceDate),
    index('idx_sales_invoices_buyer_le_date').on(table.buyerLegalEntityId, table.invoiceDate),
    index('idx_sales_invoices_corrects').on(table.correctsInvoiceId),
    check(
      'sales_invoices_corrects_chk',
      sql`(${table.correctsInvoiceId} is not null) = (${table.documentType} = ${sql.raw(`'${SalesInvoiceDocumentTypeValues.CREDIT_NOTE}'`)})`,
    ),
    check(
      'sales_invoices_payment_status_chk',
      sql`(${table.paymentStatus} is not null) = (${table.paymentTermId} is not null)`,
    ),
    check(
      'sales_invoices_e_invoice_chk',
      sql`(${table.eInvoiceReference} is null) = (${table.eInvoiceAckNumber} is null) and (${table.eInvoiceReference} is null) = (${table.eInvoiceAckDate} is null)`,
    ),
    check('sales_invoices_total_chk', sql`${table.totalAmount} = ${table.subtotal} + ${table.taxAmount}`),
    check(
      'sales_invoices_payment_term_chk',
      sql`(${table.paymentTermId} is null) = (${table.dueDate} is null) and (${table.paymentTermId} is null or ${table.buyerLegalEntityId} <> ${table.legalEntityId})`,
    ),
    ...siteDocumentPolicies({ readByOwnerSite: table.buyerSiteId, readByOwnerLegalEntity: table.buyerLegalEntityId }),
  ],
);

export type SalesInvoice = typeof salesInvoices.$inferSelect;
export type NewSalesInvoice = typeof salesInvoices.$inferInsert;

export const salesInvoiceLines = commerceSchema.table(
  'sales_invoice_lines',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    salesInvoiceId: uuid('sales_invoice_id')
      .notNull()
      .references((): AnyPgColumn => salesInvoices.id, { onDelete: 'cascade' }),
    lineNumber: integer('line_number').notNull(),
    correctsLineId: uuid('corrects_line_id').references((): AnyPgColumn => salesInvoiceLines.id, {
      onDelete: 'restrict',
    }),
    stockTransferItemId: uuid('stock_transfer_item_id').references(() => stockTransferItems.id, {
      onDelete: 'restrict',
    }),
    inventoryItemId: uuid('inventory_item_id')
      .notNull()
      .references(() => inventoryItems.id, { onDelete: 'restrict' }),
    itemName: varchar('item_name', { length: 255 }).notNull(),
    itemSku: varchar('item_sku', { length: 100 }).notNull(),
    commodityCode: varchar('commodity_code', { length: 20 }),
    uomId: uuid('uom_id')
      .notNull()
      .references(() => uom.id, { onDelete: 'restrict' }),
    uomSymbol: varchar('uom_symbol', { length: 10 }).notNull(),
    unitQty: decimal('unit_qty', { precision: 12, scale: 3, mode: 'string' }).notNull(),
    stockQty: decimal('stock_qty', { precision: 12, scale: 3, mode: 'string' }).notNull(),
    unitPrice: bigint('unit_price', { mode: 'bigint' }).notNull(),
    taxableValue: bigint('taxable_value', { mode: 'bigint' }).notNull(),
    taxAmount: bigint('tax_amount', { mode: 'bigint' }).notNull(),
    lineTotal: bigint('line_total', { mode: 'bigint' }).notNull(),
    taxClassId: uuid('tax_class_id')
      .notNull()
      .references(() => taxClasses.id, { onDelete: 'restrict' }),
    taxGroupId: uuid('tax_group_id')
      .notNull()
      .references(() => taxGroups.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('uq_sales_invoice_lines_invoice_line').on(table.salesInvoiceId, table.lineNumber),
    index('idx_sales_invoice_lines_item').on(table.inventoryItemId),
    index('idx_sales_invoice_lines_corrects').on(table.correctsLineId),
    index('idx_sales_invoice_lines_transfer_item').on(table.stockTransferItemId),
    check('sales_invoice_lines_qty_chk', sql`${table.unitQty} > 0 and ${table.stockQty} > 0`),
    check('sales_invoice_lines_total_chk', sql`${table.lineTotal} = ${table.taxableValue} + ${table.taxAmount}`),
    ...scopeFromOwnerPolicies({ owner: salesInvoices, fk: table.salesInvoiceId }),
  ],
);

export type SalesInvoiceLine = typeof salesInvoiceLines.$inferSelect;
export type NewSalesInvoiceLine = typeof salesInvoiceLines.$inferInsert;

export const salesInvoiceLineTaxes = commerceSchema.table(
  'sales_invoice_line_taxes',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    salesInvoiceLineId: uuid('sales_invoice_line_id')
      .notNull()
      .references(() => salesInvoiceLines.id, { onDelete: 'cascade' }),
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
    unique('uq_sales_invoice_line_taxes_line_component').on(table.salesInvoiceLineId, table.taxComponentId),
    index('idx_sales_invoice_line_taxes_component').on(table.taxComponentId),
    ...scopeFromOwnerPolicies({
      owner: salesInvoices,
      fk: table.salesInvoiceLineId,
      through: [{ table: salesInvoiceLines, fk: (line) => line.salesInvoiceId }],
    }),
  ],
);

export type SalesInvoiceLineTax = typeof salesInvoiceLineTaxes.$inferSelect;
export type NewSalesInvoiceLineTax = typeof salesInvoiceLineTaxes.$inferInsert;

export const salesInvoicePayments = commerceSchema.table(
  'sales_invoice_payments',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    salesInvoiceId: uuid('sales_invoice_id')
      .notNull()
      .references(() => salesInvoices.id, { onDelete: 'restrict' }),
    amount: bigint('amount', { mode: 'bigint' }).notNull(),
    paymentDate: date('payment_date', { mode: 'string' }).notNull(),
    method: settlementMethodEnum('method').notNull(),
    reference: varchar('reference', { length: 100 }),
    createdBy: uuid('created_by').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_sales_invoice_payments_invoice').on(table.salesInvoiceId),
    check('sales_invoice_payments_amount_chk', sql`${table.amount} > 0`),
    ...scopeFromOwnerPolicies({ owner: salesInvoices, fk: table.salesInvoiceId }),
  ],
);

export type SalesInvoicePayment = typeof salesInvoicePayments.$inferSelect;
export type NewSalesInvoicePayment = typeof salesInvoicePayments.$inferInsert;
