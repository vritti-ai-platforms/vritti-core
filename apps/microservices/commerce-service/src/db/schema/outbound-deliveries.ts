import type { Address } from '@vritti/api-sdk/address';
import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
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
  organizationIdColumn,
  scopeFromOwnerPolicies,
  siteDocumentColumns,
  siteDocumentPolicies,
} from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import {
  deliveryShipmentStatusEnum,
  type OutboundDeliveryStatus,
  OutboundDeliveryStatusValues,
  outboundDeliveryKindEnum,
  outboundDeliveryStatusEnum,
} from './enums';
import { inventoryItems } from './inventory-items';
import { orderItems } from './orders';
import { parties, partyTaxRegistrations } from './parties';
import { paymentTerms } from './payment-terms';
import { purchaseOrderItems } from './purchase-orders';

// The statuses of a delivery whose stock has not left the site yet
export const OPEN_OUTBOUND_DELIVERY_STATUSES: readonly OutboundDeliveryStatus[] = [
  OutboundDeliveryStatusValues.WAITING,
  OutboundDeliveryStatusValues.PACKING,
  OutboundDeliveryStatusValues.PACKED,
  OutboundDeliveryStatusValues.READY_FOR_PICKUP,
];

export const outboundDeliveries = commerceSchema.table(
  'outbound_deliveries',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    ...siteDocumentColumns(),
    deliveryNumber: varchar('delivery_number', { length: 50 }).notNull(),
    kind: outboundDeliveryKindEnum('kind').notNull(),
    status: outboundDeliveryStatusEnum('status').notNull().default('WAITING'),
    shipmentStatus: deliveryShipmentStatusEnum('shipment_status'),
    onHold: boolean('on_hold').notNull().default(false),
    holdReason: text('hold_reason'),
    partyId: uuid('party_id').references(() => parties.id, { onDelete: 'restrict' }),
    receivingSiteId: uuid('receiving_site_id'),
    shipToName: varchar('ship_to_name', { length: 255 }),
    shipToPhone: varchar('ship_to_phone', { length: 20 }),
    shipToAddress: jsonb('ship_to_address').$type<Address>(),
    goodsIssuedAt: timestamp('goods_issued_at', { withTimezone: true }),
    logisticsShipmentId: uuid('logistics_shipment_id'),
    reversedAt: timestamp('reversed_at', { withTimezone: true }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    transportDocumentName: varchar('transport_document_name', { length: 100 }),
    transportDocumentNumber: varchar('transport_document_number', { length: 100 }),
    transportDocumentDate: date('transport_document_date', { mode: 'string' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_outbound_deliveries_org_number').on(table.organizationId, table.deliveryNumber),
    unique('uq_outbound_deliveries_logistics_shipment').on(table.logisticsShipmentId),
    index('idx_outbound_deliveries_site_status').on(table.organizationId, table.siteId, table.status),
    index('idx_outbound_deliveries_receiving_site').on(table.receivingSiteId),
    index('idx_outbound_deliveries_party').on(table.partyId),
    check(
      'outbound_deliveries_receiver_chk',
      sql`(${table.kind}::text = 'SALE') = (${table.receivingSiteId} is null) and (${table.kind}::text = 'SALE' or ${table.partyId} is not null)`,
    ),
    check(
      'outbound_deliveries_ship_to_chk',
      sql`${table.shipToAddress} is null or ${table.shipToAddress} ?& array['countryCode', 'line1']`,
    ),
    check(
      'outbound_deliveries_goods_issue_chk',
      sql`(${table.goodsIssuedAt} is not null) = (${table.status}::text = 'SHIPPED') and (${table.reversedAt} is null or ${table.goodsIssuedAt} is not null)`,
    ),
    check(
      'outbound_deliveries_cancelled_chk',
      sql`(${table.cancelledAt} is not null) = (${table.status}::text = 'CANCELLED')`,
    ),
    check('outbound_deliveries_hold_chk', sql`(${table.holdReason} is null) or ${table.onHold}`),
    check(
      'outbound_deliveries_transport_document_chk',
      sql`(${table.transportDocumentName} is null) = (${table.transportDocumentNumber} is null) and (${table.transportDocumentNumber} is null) = (${table.transportDocumentDate} is null)`,
    ),
    ...siteDocumentPolicies({ readByOwnerSite: table.receivingSiteId }),
  ],
);

export type OutboundDelivery = typeof outboundDeliveries.$inferSelect;
export type NewOutboundDelivery = typeof outboundDeliveries.$inferInsert;

export const outboundDeliveryItems = commerceSchema.table(
  'outbound_delivery_items',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    outboundDeliveryId: uuid('outbound_delivery_id')
      .notNull()
      .references(() => outboundDeliveries.id, { onDelete: 'cascade' }),
    orderItemId: uuid('order_item_id').references(() => orderItems.id, { onDelete: 'restrict' }),
    purchaseOrderItemId: uuid('purchase_order_item_id').references(() => purchaseOrderItems.id, {
      onDelete: 'restrict',
    }),
    inventoryItemId: uuid('inventory_item_id').references(() => inventoryItems.id, { onDelete: 'restrict' }),
    name: varchar('name', { length: 500 }).notNull(),
    code: varchar('code', { length: 200 }),
    quantity: decimal('quantity', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    allocatedQuantity: decimal('allocated_quantity', { precision: 12, scale: 3, mode: 'number' }).notNull().default(0),
    fulfilledQuantity: decimal('fulfilled_quantity', { precision: 12, scale: 3, mode: 'number' }).notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('uq_outbound_delivery_items_order_item').on(table.outboundDeliveryId, table.orderItemId),
    unique('uq_outbound_delivery_items_po_item').on(table.outboundDeliveryId, table.purchaseOrderItemId),
    index('idx_outbound_delivery_items_order_item').on(table.orderItemId),
    index('idx_outbound_delivery_items_po_item').on(table.purchaseOrderItemId),
    check(
      'outbound_delivery_items_source_chk',
      sql`(${table.orderItemId} is null) <> (${table.purchaseOrderItemId} is null) and (${table.purchaseOrderItemId} is null) = (${table.inventoryItemId} is null)`,
    ),
    check(
      'outbound_delivery_items_quantity_chk',
      sql`${table.quantity} > 0 and ${table.allocatedQuantity} >= 0 and ${table.fulfilledQuantity} >= 0 and ${table.allocatedQuantity} <= ${table.quantity} and ${table.fulfilledQuantity} <= ${table.quantity}`,
    ),
    ...scopeFromOwnerPolicies({ owner: outboundDeliveries, fk: table.outboundDeliveryId }),
  ],
);

export type OutboundDeliveryItem = typeof outboundDeliveryItems.$inferSelect;
export type NewOutboundDeliveryItem = typeof outboundDeliveryItems.$inferInsert;

export const outboundDeliveryTransferTerms = commerceSchema.table(
  'outbound_delivery_transfer_terms',
  {
    outboundDeliveryId: uuid('outbound_delivery_id')
      .primaryKey()
      .references(() => outboundDeliveries.id, { onDelete: 'cascade' }),
    organizationId: organizationIdColumn(),
    buyerLegalEntityId: uuid('buyer_legal_entity_id').notNull(),
    sellerRegistrationId: uuid('seller_registration_id').references(() => partyTaxRegistrations.id, {
      onDelete: 'restrict',
    }),
    buyerRegistrationId: uuid('buyer_registration_id').references(() => partyTaxRegistrations.id, {
      onDelete: 'restrict',
    }),
    sellerAddress: jsonb('seller_address').$type<Address>().notNull(),
    fiscalYearStartMonth: integer('fiscal_year_start_month').notNull(),
    invoiceExpected: boolean('invoice_expected').notNull(),
    currencyCode: varchar('currency_code', { length: 3 }).notNull(),
    transferMarkupPercent: decimal('transfer_markup_percent', { precision: 5, scale: 2, mode: 'string' }),
    paymentTermId: uuid('payment_term_id').references(() => paymentTerms.id, { onDelete: 'restrict' }),
  },
  (table) => [
    check('outbound_delivery_transfer_terms_fiscal_year_chk', sql`${table.fiscalYearStartMonth} between 1 and 12`),
    check(
      'outbound_delivery_transfer_terms_intercompany_chk',
      sql`(${table.transferMarkupPercent} is null) = (${table.paymentTermId} is null)`,
    ),
    check(
      'outbound_delivery_transfer_terms_invoice_chk',
      sql`not ${table.invoiceExpected} or (${table.sellerRegistrationId} is not null and ${table.buyerRegistrationId} is not null)`,
    ),
    ...scopeFromOwnerPolicies({ owner: outboundDeliveries, fk: table.outboundDeliveryId, ownerIs: 'siteDocument' }),
  ],
);

export type OutboundDeliveryTransferTerms = typeof outboundDeliveryTransferTerms.$inferSelect;
export type NewOutboundDeliveryTransferTerms = typeof outboundDeliveryTransferTerms.$inferInsert;
