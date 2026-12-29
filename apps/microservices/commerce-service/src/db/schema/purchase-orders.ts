import type { Address } from '@vritti/api-sdk/address';
import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  bigint,
  boolean,
  check,
  date,
  decimal,
  index,
  jsonb,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import {
  organizationIdColumn,
  purchasingOrganizationIdColumn,
  scopeFromOwnerPolicies,
  siteDocumentColumns,
  siteDocumentPolicies,
  siteStratum,
} from '@vritti/workspace-scope';
import type { FrozenPriceStep } from './checkouts';
import { commerceSchema } from './commerce-schema';
import {
  linePriceSourceEnum,
  PurchaseOrderStatusValues,
  purchaseConfirmationEnum,
  purchaseInvoiceMatchingEnum,
  purchaseInvoicingEnum,
  purchaseOrderBillingStatusEnum,
  purchaseOrderingEnum,
  purchaseOrderReceiptStatusEnum,
  purchaseOrderStatusEnum,
} from './enums';
import { type ExchangeRatio, UNIT_EXCHANGE_RATIO } from './exchange-ratio';
import { inventoryItemMrps } from './inventory-item-mrps';
import { inventoryItems } from './inventory-items';
import { paymentTerms } from './payment-terms';
import { purchasingGroups } from './purchasing-groups';
import { suppliers } from './suppliers';
import { uom } from './uom';

// The statuses a PO is done with: nothing more on it is coming to the site
export const CLOSED_PURCHASE_ORDER_STATUSES = [
  PurchaseOrderStatusValues.CANCELLED,
  PurchaseOrderStatusValues.REJECTED,
  PurchaseOrderStatusValues.DELIVERY_COMPLETED,
];

export const purchaseOrders = commerceSchema.table(
  'purchase_orders',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    ...siteDocumentColumns(),
    purchasingOrganizationId: purchasingOrganizationIdColumn(),
    purchasingGroupId: uuid('purchasing_group_id')
      .notNull()
      .references(() => purchasingGroups.id, { onDelete: 'restrict' }),
    supplierId: uuid('supplier_id')
      .notNull()
      .references(() => suppliers.id),
    supplyingSiteId: uuid('supplying_site_id'),
    poNumber: varchar('po_number', { length: 50 }).notNull(),
    status: purchaseOrderStatusEnum('status').notNull().default('DRAFT'),
    receiptStatus: purchaseOrderReceiptStatusEnum('receipt_status').notNull().default('NOT_RECEIVED'),
    invoiceStatus: purchaseOrderBillingStatusEnum('invoice_status').notNull().default('NOTHING_TO_INVOICE'),
    paymentTermId: uuid('payment_term_id').references(() => paymentTerms.id, { onDelete: 'restrict' }),
    currencyCode: varchar('currency_code', { length: 3 }).notNull(),
    exchangeRate: jsonb('exchange_ratio').$type<ExchangeRatio>().notNull().default(UNIT_EXCHANGE_RATIO),
    exchangeRateFixed: boolean('exchange_rate_fixed').notNull().default(false),
    // Rates from the currencies of lines priced in another of the supplier's currencies into the PO currency,
    // as decimal strings: { "USD": "83.250000" } reads 1 USD = 83.25 in the PO currency
    conversionRates: jsonb('conversion_ratios').$type<Record<string, ExchangeRatio>>().notNull().default({}),
    orderDate: date('order_date', { mode: 'string' }).notNull(),
    orderDateFixed: boolean('order_date_fixed').notNull().default(false),
    taxDate: date('tax_date', { mode: 'string' }).notNull(),
    notes: text('notes'),
    // The supplier contact copied from the purchasing org's terms when the PO is created (or set on the draft); kept as sent
    orderContactName: varchar('order_contact_name', { length: 255 }),
    orderEmail: varchar('order_email', { length: 255 }),
    orderPhone: varchar('order_phone', { length: 255 }),
    orderAddress: jsonb('order_address').$type<Address>(),
    totalAmount: bigint('total_amount', { mode: 'bigint' }).notNull().default(0n),
    ordering: purchaseOrderingEnum('ordering').notNull().default('ORDER_REQUIRED'),
    invoiceExpected: boolean('invoice_expected').notNull().default(true),
    approvalEnabled: boolean('approval_enabled').notNull().default(false),
    approvalThreshold: bigint('approval_threshold', { mode: 'bigint' }),
    approvalCurrencyCode: varchar('approval_currency_code', { length: 3 }),
    qualityCheckEnabled: boolean('quality_check_enabled').notNull().default(false),
    sendRequestedBy: uuid('send_requested_by'),
    sendRequestedAt: timestamp('send_requested_at', { withTimezone: true }),
    approvedBy: uuid('approved_by'),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    rejectionReason: text('rejection_reason'),
    rejectedBy: uuid('rejected_by'),
    rejectedAt: timestamp('rejected_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_purchase_orders_org_po_number').on(table.organizationId, table.poNumber),
    index('idx_purchase_orders_site').on(table.organizationId, table.siteId),
    index('idx_purchase_orders_purchasing_org').on(table.organizationId, table.purchasingOrganizationId),
    index('idx_purchase_orders_purchasing_group').on(table.purchasingGroupId),
    index('idx_purchase_orders_site_open')
      .on(table.organizationId, table.siteId)
      .where(
        sql`${table.status} not in (${sql.raw(CLOSED_PURCHASE_ORDER_STATUSES.map((status) => `'${status}'`).join(', '))})`,
      ),
    index('idx_purchase_orders_supplier').on(table.supplierId),
    uniqueIndex('uq_purchase_orders_open_draft')
      .on(
        table.organizationId,
        table.siteId,
        table.supplierId,
        siteStratum(table.purchasingGroupId),
        table.currencyCode,
        sql`(case when ${table.orderDateFixed} then ${table.orderDate} else 'infinity'::date end)`,
      )
      .where(sql`${table.status} = ${sql.raw(`'${PurchaseOrderStatusValues.DRAFT}'`)}`),
    check(
      'purchase_orders_payment_term_chk',
      sql`${table.paymentTermId} is not null or ${table.supplyingSiteId} is not null`,
    ),
    check(
      'purchase_orders_exchange_ratio_chk',
      sql`(${table.exchangeRate}->>'fromUnits')::int > 0 and (${table.exchangeRate}->>'toUnits')::int > 0`,
    ),
    check(
      'purchase_orders_invoice_expected_chk',
      sql`${table.invoiceExpected} or ${table.supplyingSiteId} is not null`,
    ),
    ...siteDocumentPolicies({
      purchasingOrgWrites: true,
      purchasingGroups: true,
      readByOwnerSite: table.supplyingSiteId,
    }),
  ],
);

export type PurchaseOrder = typeof purchaseOrders.$inferSelect;
export type NewPurchaseOrder = typeof purchaseOrders.$inferInsert;

export const purchaseOrderItems = commerceSchema.table(
  'purchase_order_items',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    purchaseOrderId: uuid('purchase_order_id')
      .notNull()
      .references(() => purchaseOrders.id, { onDelete: 'cascade' }),
    inventoryItemId: uuid('inventory_item_id')
      .notNull()
      .references(() => inventoryItems.id),
    expectedDeliveryDate: date('expected_delivery_date', { mode: 'string' }).notNull(),
    taxDate: date('tax_date', { mode: 'string' }).notNull(),
    isTaxDateOverridden: boolean('is_tax_date_overridden').notNull().default(false),
    uomId: uuid('uom_id')
      .notNull()
      .references(() => uom.id, { onDelete: 'restrict' }),
    // The supplier item's code and name when the line was ordered, kept as sent; later changes to the supplier item
    // leave them as they are
    supplierItemCode: varchar('supplier_item_code', { length: 100 }),
    supplierItemName: varchar('supplier_item_name', { length: 255 }),
    uomQty: decimal('uom_qty', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    mrpId: uuid('mrp_id').references(() => inventoryItemMrps.id, { onDelete: 'restrict' }),
    schemeBuyQty: decimal('scheme_buy_qty', { precision: 12, scale: 3, mode: 'number' }),
    schemeFreeQty: decimal('scheme_free_qty', { precision: 12, scale: 3, mode: 'number' }),
    hasScheme: boolean('has_scheme').notNull().default(false),
    primaryUomQty: decimal('primary_uom_qty', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    freePrimaryQty: decimal('free_primary_qty', { precision: 12, scale: 3, mode: 'number' }).notNull().default(0),
    receivedPrimaryQty: decimal('received_primary_qty', { precision: 12, scale: 3, mode: 'number' })
      .notNull()
      .default(0),
    rejectedPrimaryQty: decimal('rejected_primary_qty', { precision: 12, scale: 3, mode: 'number' })
      .notNull()
      .default(0),
    invoicedPrimaryQty: decimal('invoiced_primary_qty', { precision: 12, scale: 3, mode: 'number' })
      .notNull()
      .default(0),
    returnedPrimaryQty: decimal('returned_primary_qty', { precision: 12, scale: 3, mode: 'number' })
      .notNull()
      .default(0),
    cancelledPrimaryQty: decimal('cancelled_primary_qty', { precision: 12, scale: 3, mode: 'number' })
      .notNull()
      .default(0),
    primaryUomUnitPrice: bigint('primary_uom_unit_price', { mode: 'bigint' }).notNull(),
    unitPrice: bigint('unit_price', { mode: 'bigint' }).notNull(),
    contentUomId: uuid('content_uom_id').references(() => uom.id, { onDelete: 'restrict' }),
    contentUnitPrice: bigint('content_unit_price', { mode: 'bigint' }),
    contentUomQty: decimal('content_uom_qty', { precision: 12, scale: 3, mode: 'number' }),
    contentPrimaryUomQty: decimal('content_primary_uom_qty', { precision: 12, scale: 3, mode: 'number' }),
    isEstimatedPrice: boolean('is_estimated_price').notNull().default(false),
    confirmation: purchaseConfirmationEnum('confirmation').notNull().default('NONE'),
    invoicing: purchaseInvoicingEnum('invoicing').notNull().default('SUPPLIER_INVOICE'),
    // How much less than ordered still completes the delivery, and how much more is accepted, in percent of what is due
    underDeliveryTolerancePct: decimal('under_delivery_tolerance_pct', { precision: 5, scale: 2, mode: 'number' })
      .notNull()
      .default(0),
    overDeliveryTolerancePct: decimal('over_delivery_tolerance_pct', { precision: 5, scale: 2, mode: 'number' })
      .notNull()
      .default(0),
    unlimitedOverDelivery: boolean('unlimited_over_delivery').notNull().default(false),
    // Nothing more is expected of the line; goods that still come can be received
    deliveryCompleted: boolean('delivery_completed').notNull().default(false),
    invoiceMatching: purchaseInvoiceMatchingEnum('invoice_matching').notNull().default('GOODS_RECEIPT'),
    // No more invoices are expected of the line
    finalInvoice: boolean('final_invoice').notNull().default(false),
    priceSteps: jsonb('price_steps').$type<FrozenPriceStep[]>(),
    priceSource: linePriceSourceEnum('price_source'),
    deliveryCostTermsCopied: boolean('delivery_cost_terms_copied').notNull().default(false),
    totalPrice: bigint('total_price', { mode: 'bigint' }).notNull(),
    currencyCode: varchar('currency_code', { length: 3 }).notNull(),
    // The supplier item's own price when it is in another currency than the PO; unit_price is its conversion
    sourceCurrencyCode: varchar('source_currency_code', { length: 3 }),
    sourceUnitPrice: bigint('source_unit_price', { mode: 'bigint' }),
    sourceContentUnitPrice: bigint('source_content_unit_price', { mode: 'bigint' }),
  },
  (table) => [
    unique('uq_purchase_order_items_po_item_price')
      .on(
        table.purchaseOrderId,
        table.inventoryItemId,
        table.uomId,
        table.mrpId,
        table.unitPrice,
        table.contentUnitPrice,
        table.schemeBuyQty,
        table.schemeFreeQty,
      )
      .nullsNotDistinct(),
    check(
      'purchase_order_items_content_price_chk',
      sql`(${table.contentUomId} IS NULL AND ${table.contentUnitPrice} IS NULL AND ${table.contentUomQty} IS NULL AND ${table.contentPrimaryUomQty} IS NULL AND ${table.sourceContentUnitPrice} IS NULL)
        OR (${table.contentUomId} IS NOT NULL AND ${table.contentUnitPrice} > 0 AND ${table.contentUomQty} > 0 AND ${table.contentPrimaryUomQty} > 0)`,
    ),
    check(
      'purchase_order_items_delivery_tolerances_chk',
      sql`${table.underDeliveryTolerancePct} BETWEEN 0 AND 100 AND ${table.overDeliveryTolerancePct} >= 0`,
    ),
    index('idx_purchase_order_items_po').on(table.purchaseOrderId),
    // What is on order for one item across sites (siteOnOrderByItem narrowed to an item) starts from its lines
    index('idx_purchase_order_items_item').on(table.inventoryItemId),
    ...scopeFromOwnerPolicies({
      owner: purchaseOrders,
      fk: table.purchaseOrderId,
      ownerIs: 'siteDocumentWithPurchasingOrgGrouped',
    }),
  ],
);

export type PurchaseOrderItem = typeof purchaseOrderItems.$inferSelect;
export type NewPurchaseOrderItem = typeof purchaseOrderItems.$inferInsert;

// What the outer PO line still has to bring to its site, in primary units: ordered and free less cancelled, less what
// was received and kept; never below 0, and nothing once its delivery is completed. Only a PO that is not closed still
// brings it
export const purchaseOrderItemOpenQty = sql<number>`case when ${purchaseOrderItems.deliveryCompleted} then 0 else greatest(${purchaseOrderItems.primaryUomQty} + ${purchaseOrderItems.freePrimaryQty} - ${purchaseOrderItems.cancelledPrimaryQty} - (${purchaseOrderItems.receivedPrimaryQty} - ${purchaseOrderItems.returnedPrimaryQty}), 0) end`;
