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
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import {
  legalEntityDocumentPolicies,
  legalEntityIdColumn,
  organizationIdColumn,
  scopeFromOwnerPolicies,
  siteIdColumn,
} from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { customerBilling, customerBillingPayments } from './customer-billing';
import { customsDeclarations } from './customs-declarations';
import { purchaseOrderDeliveryCostReceipts } from './delivery-costs';
import {
  settlementMethodEnum,
  supplierBillingDocumentTypeEnum,
  supplierBillingHoldCodeEnum,
  supplierBillingHoldStatusEnum,
  supplierBillingLineTypeEnum,
  supplierBillingPaymentStatusEnum,
  supplierBillingSourceEnum,
  supplierBillingStatusEnum,
} from './enums';
import { type ExchangeRatio, UNIT_EXCHANGE_RATIO } from './exchange-ratio';
import { goodsReceiptItems } from './goods-receipt-items';
import { goodsReceiptLots } from './goods-receipt-lots';
import { importConsignmentCosts } from './import-consignment-costs';
import { inventoryItems } from './inventory-items';
import { partyTaxRegistrations } from './parties';
import { paymentTerms } from './payment-terms';
import { purchaseOrderItems, purchaseOrders } from './purchase-orders';
import { suppliers } from './suppliers';
import { uom } from './uom';

export const supplierBilling = commerceSchema.table(
  'supplier_billing',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    legalEntityId: legalEntityIdColumn().notNull(),
    siteId: siteIdColumn(),
    supplierId: uuid('supplier_id')
      .notNull()
      .references(() => suppliers.id),
    partyTaxRegistrationId: uuid('party_tax_registration_id').references(() => partyTaxRegistrations.id, {
      onDelete: 'restrict',
    }),
    documentType: supplierBillingDocumentTypeEnum('document_type').notNull().default('INVOICE'),
    correctsBillingId: uuid('corrects_billing_id').references((): AnyPgColumn => supplierBilling.id, {
      onDelete: 'restrict',
    }),
    settlesBillingId: uuid('settles_billing_id').references((): AnyPgColumn => supplierBilling.id, {
      onDelete: 'restrict',
    }),
    purchaseOrderId: uuid('purchase_order_id').references(() => purchaseOrders.id, { onDelete: 'restrict' }),
    customerBillingId: uuid('customer_billing_id').references(() => customerBilling.id, { onDelete: 'restrict' }),
    documentNumber: varchar('document_number', { length: 100 }).notNull(),
    documentDate: date('document_date', { mode: 'string' }).notNull(),
    taxDate: date('tax_date', { mode: 'string' }).notNull(),
    source: supplierBillingSourceEnum('source').notNull().default('ENTERED'),
    currencyCode: varchar('currency_code', { length: 3 }).notNull(),
    exchangeRate: jsonb('exchange_ratio').$type<ExchangeRatio>().notNull().default(UNIT_EXCHANGE_RATIO),
    // All three empty only on a billing between sites of one of our companies, which owes nothing
    paymentTermId: uuid('payment_term_id').references(() => paymentTerms.id, { onDelete: 'restrict' }),
    dueDate: date('due_date', { mode: 'string' }),
    status: supplierBillingStatusEnum('status').notNull().default('DRAFT'),
    paymentStatus: supplierBillingPaymentStatusEnum('payment_status').default('UNPAID'),
    subtotal: bigint('subtotal', { mode: 'bigint' }).notNull().default(0n),
    discountAmount: bigint('discount_amount', { mode: 'bigint' }).notNull().default(0n),
    taxAmount: bigint('tax_amount', { mode: 'bigint' }).notNull().default(0n),
    totalAmount: bigint('total_amount', { mode: 'bigint' }).notNull().default(0n),
    openHoldCount: integer('open_hold_count').notNull().default(0),
    notes: text('notes'),
    postedBy: uuid('posted_by'),
    postedAt: timestamp('posted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_supplier_billing_supplier_type_number').on(table.supplierId, table.documentType, table.documentNumber),
    check(
      'supplier_billing_payment_chk',
      sql`(${table.paymentTermId} is null) = (${table.dueDate} is null) and (${table.paymentTermId} is null) = (${table.paymentStatus} is null) and (${table.paymentTermId} is not null or ${table.source}::text = 'INTERCOMPANY')`,
    ),
    check(
      'supplier_billing_exchange_ratio_chk',
      sql`(${table.exchangeRate}->>'fromUnits')::int > 0 and (${table.exchangeRate}->>'toUnits')::int > 0`,
    ),
    index('idx_supplier_billing_le').on(table.legalEntityId),
    index('idx_supplier_billing_site').on(table.siteId),
    index('idx_supplier_billing_supplier').on(table.supplierId),
    index('idx_supplier_billing_corrects').on(table.correctsBillingId),
    index('idx_supplier_billing_settles').on(table.settlesBillingId),
    index('idx_supplier_billing_purchase_order').on(table.purchaseOrderId),
    unique('uq_supplier_billing_customer_billing').on(table.customerBillingId, table.documentType),
    check(
      'supplier_billing_corrects_chk',
      sql`(${table.correctsBillingId} IS NOT NULL) = (${table.documentType} IN ('CREDIT_NOTE', 'DEBIT_NOTE'))`,
    ),
    check(
      'supplier_billing_settles_chk',
      sql`${table.settlesBillingId} IS NULL OR ${table.documentType} = 'CREDIT_NOTE'`,
    ),
    check(
      'supplier_billing_purchase_order_chk',
      sql`(${table.purchaseOrderId} IS NOT NULL) = (${table.documentType} = 'DOWN_PAYMENT_REQUEST')`,
    ),
    ...legalEntityDocumentPolicies(),
  ],
);

export type SupplierBilling = typeof supplierBilling.$inferSelect;
export type NewSupplierBilling = typeof supplierBilling.$inferInsert;

export const supplierBillingLines = commerceSchema.table(
  'supplier_billing_lines',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    supplierBillingId: uuid('supplier_billing_id')
      .notNull()
      .references((): AnyPgColumn => supplierBilling.id, { onDelete: 'cascade' }),
    lineType: supplierBillingLineTypeEnum('line_type').notNull().default('ITEM'),
    purchaseOrderItemId: uuid('purchase_order_item_id').references(() => purchaseOrderItems.id),
    goodsReceiptItemId: uuid('goods_receipt_item_id').references(() => goodsReceiptItems.id),
    goodsReceiptLotId: uuid('goods_receipt_lot_id').references(() => goodsReceiptLots.id),
    deliveryCostReceiptId: uuid('delivery_cost_receipt_id').references(() => purchaseOrderDeliveryCostReceipts.id, {
      onDelete: 'restrict',
    }),
    importConsignmentCostId: uuid('import_consignment_cost_id').references(() => importConsignmentCosts.id, {
      onDelete: 'restrict',
    }),
    customsDeclarationId: uuid('customs_declaration_id').references(() => customsDeclarations.id, {
      onDelete: 'restrict',
    }),
    inventoryItemId: uuid('inventory_item_id').references(() => inventoryItems.id),
    uomId: uuid('uom_id').references(() => uom.id),
    invoicedQty: decimal('invoiced_qty', { precision: 12, scale: 3, mode: 'number' }),
    freeQty: decimal('free_qty', { precision: 12, scale: 3, mode: 'number' }),
    invoicedPrimaryQty: decimal('invoiced_primary_qty', { precision: 12, scale: 3, mode: 'number' }),
    freePrimaryQty: decimal('free_primary_qty', { precision: 12, scale: 3, mode: 'number' }),
    description: varchar('description', { length: 200 }),
    unitPrice: bigint('unit_price', { mode: 'bigint' }).notNull(),
    contentUomId: uuid('content_uom_id').references(() => uom.id, { onDelete: 'restrict' }),
    contentUnitPrice: bigint('content_unit_price', { mode: 'bigint' }),
    contentQty: decimal('content_qty', { precision: 12, scale: 3, mode: 'number' }),
    discountAmount: bigint('discount_amount', { mode: 'bigint' }).notNull().default(0n),
    taxAmount: bigint('tax_amount', { mode: 'bigint' }).notNull().default(0n),
    lineTotal: bigint('line_total', { mode: 'bigint' }).notNull(),
    // Billed by the supplier but not accepted: the invoice keeps it as printed and a credit note takes it off
    isRefused: boolean('is_refused').notNull().default(false),
    varianceAmount: bigint('variance_amount', { mode: 'bigint' }).notNull().default(0n),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index('idx_supplier_billing_lines_invoice').on(table.supplierBillingId),
    index('idx_supplier_billing_lines_po_item').on(table.purchaseOrderItemId),
    index('idx_supplier_billing_lines_gr_item').on(table.goodsReceiptItemId),
    index('idx_supplier_billing_lines_gr_lot').on(table.goodsReceiptLotId),
    index('idx_supplier_billing_lines_delivery_cost_receipt').on(table.deliveryCostReceiptId),
    index('idx_supplier_billing_lines_import_cost').on(table.importConsignmentCostId),
    index('idx_supplier_billing_lines_customs_declaration').on(table.customsDeclarationId),
    check(
      'supplier_billing_lines_content_price_chk',
      sql`(${table.contentUomId} IS NULL AND ${table.contentUnitPrice} IS NULL AND ${table.contentQty} IS NULL)
        OR (${table.contentUomId} IS NOT NULL AND ${table.contentUnitPrice} > 0 AND ${table.contentQty} >= 0 AND ${table.lineType} = 'ITEM')`,
    ),
    check(
      'supplier_billing_lines_item_chk',
      sql`${table.lineType} <> 'ITEM' OR (${table.purchaseOrderItemId} IS NOT NULL AND ${table.inventoryItemId} IS NOT NULL AND ${table.uomId} IS NOT NULL AND ${table.invoicedQty} IS NOT NULL AND ${table.freeQty} IS NOT NULL AND ${table.invoicedPrimaryQty} IS NOT NULL AND ${table.freePrimaryQty} IS NOT NULL)`,
    ),
    check(
      'supplier_billing_lines_refused_chk',
      sql`NOT ${table.isRefused} OR (${table.lineType} = 'ITEM' AND ${table.goodsReceiptItemId} IS NULL)`,
    ),
    check(
      'supplier_billing_lines_charge_chk',
      sql`${table.lineType} <> 'CHARGE' OR (${table.purchaseOrderItemId} IS NULL AND ${table.goodsReceiptItemId} IS NULL AND ${table.goodsReceiptLotId} IS NULL AND ${table.inventoryItemId} IS NULL)`,
    ),
    check(
      'supplier_billing_lines_delivery_cost_chk',
      sql`(${table.lineType}::text = 'DELIVERY_COST') = (${table.deliveryCostReceiptId} IS NOT NULL) AND (${table.lineType}::text <> 'DELIVERY_COST' OR (${table.purchaseOrderItemId} IS NULL AND ${table.goodsReceiptItemId} IS NULL AND ${table.goodsReceiptLotId} IS NULL AND ${table.inventoryItemId} IS NULL AND ${table.uomId} IS NULL AND ${table.invoicedPrimaryQty} > 0))`,
    ),
    check(
      'supplier_billing_lines_import_chk',
      sql`(${table.lineType}::text = 'IMPORT_COST') = (${table.importConsignmentCostId} IS NOT NULL) AND (${table.lineType}::text = 'DUTY_REIMBURSEMENT') = (${table.customsDeclarationId} IS NOT NULL) AND (${table.lineType}::text NOT IN ('IMPORT_COST', 'DUTY_REIMBURSEMENT') OR (${table.purchaseOrderItemId} IS NULL AND ${table.goodsReceiptItemId} IS NULL AND ${table.goodsReceiptLotId} IS NULL AND ${table.inventoryItemId} IS NULL AND ${table.uomId} IS NULL))`,
    ),
    check(
      'supplier_billing_lines_receipt_chk',
      sql`${table.goodsReceiptLotId} IS NULL OR ${table.goodsReceiptItemId} IS NOT NULL`,
    ),
    ...scopeFromOwnerPolicies({
      owner: supplierBilling,
      fk: table.supplierBillingId,
      ownerIs: 'siteDocumentWithLegalEntityRows',
    }),
  ],
);

export type SupplierBillingLine = typeof supplierBillingLines.$inferSelect;
export type NewSupplierBillingLine = typeof supplierBillingLines.$inferInsert;

export const supplierBillingHolds = commerceSchema.table(
  'supplier_billing_holds',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    supplierBillingId: uuid('supplier_billing_id')
      .notNull()
      .references(() => supplierBilling.id, { onDelete: 'cascade' }),
    supplierBillingLineId: uuid('supplier_billing_line_id').references(() => supplierBillingLines.id, {
      onDelete: 'cascade',
    }),
    code: supplierBillingHoldCodeEnum('code').notNull(),
    detail: text('detail').notNull(),
    blocksPayment: boolean('blocks_payment').notNull(),
    status: supplierBillingHoldStatusEnum('status').notNull().default('OPEN'),
    releasedBy: uuid('released_by'),
    releasedAt: timestamp('released_at', { withTimezone: true }),
    releaseReason: text('release_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_supplier_billing_holds_invoice_line_code')
      .on(table.supplierBillingId, table.supplierBillingLineId, table.code)
      .nullsNotDistinct(),
    index('idx_supplier_billing_holds_invoice').on(table.supplierBillingId, table.status),
    check(
      'supplier_billing_holds_release_chk',
      sql`${table.status} <> 'RELEASED' OR (${table.releaseReason} IS NOT NULL AND ${table.releasedBy} IS NOT NULL AND ${table.releasedAt} IS NOT NULL)`,
    ),
    ...scopeFromOwnerPolicies({
      owner: supplierBilling,
      fk: table.supplierBillingId,
      ownerIs: 'siteDocumentWithLegalEntityRows',
    }),
  ],
);

export type SupplierBillingHold = typeof supplierBillingHolds.$inferSelect;
export type NewSupplierBillingHold = typeof supplierBillingHolds.$inferInsert;

export const supplierBillingPayments = commerceSchema.table(
  'supplier_billing_payments',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    supplierBillingId: uuid('supplier_billing_id')
      .notNull()
      .references(() => supplierBilling.id, { onDelete: 'restrict' }),
    customerBillingPaymentId: uuid('customer_billing_payment_id').references(() => customerBillingPayments.id, {
      onDelete: 'restrict',
    }),
    amount: bigint('amount', { mode: 'bigint' }).notNull(),
    paymentDate: date('payment_date', { mode: 'string' }).notNull(),
    method: settlementMethodEnum('method').notNull(),
    reference: varchar('reference', { length: 100 }),
    createdBy: uuid('created_by').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_supplier_billing_payments_billing').on(table.supplierBillingId),
    unique('uq_supplier_billing_payments_customer_billing_payment').on(table.customerBillingPaymentId),
    check('supplier_billing_payments_amount_chk', sql`${table.amount} > 0`),
    ...scopeFromOwnerPolicies({
      owner: supplierBilling,
      fk: table.supplierBillingId,
      ownerIs: 'siteDocumentWithLegalEntityRows',
    }),
  ],
);

export type SupplierBillingPayment = typeof supplierBillingPayments.$inferSelect;
export type NewSupplierBillingPayment = typeof supplierBillingPayments.$inferInsert;
