import type { Address } from '@vritti/api-sdk/address';
import { type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  bigint,
  boolean,
  check,
  decimal,
  index,
  jsonb,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, siteDocumentColumns, siteDocumentPolicies } from '@vritti/workspace-scope';
import { checkouts } from './checkouts';
import { commerceSchema } from './commerce-schema';
import { orderPaymentStatusEnum, orderSourceEnum, orderStatusEnum, orderTypeEnum } from './enums';
import { type ExchangeRatio, UNIT_EXCHANGE_RATIO } from './exchange-ratio';
import { offeringVariants } from './offering-variants';
import { offerings } from './offerings';
import { addressPart, parties } from './parties';
import { purchaseOrderItems, purchaseOrders } from './purchase-orders';

export const orders = commerceSchema.table(
  'orders',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    ...siteDocumentColumns(),
    orderNumber: varchar('order_number', { length: 50 }).notNull(),
    type: orderTypeEnum('type').notNull(),
    channel: orderSourceEnum('channel').notNull(),
    status: orderStatusEnum('status').notNull().default('UNFULFILLED'),
    paymentStatus: orderPaymentStatusEnum('payment_status'),
    onHold: boolean('on_hold').notNull().default(false),
    holdReason: text('hold_reason'),
    partyId: uuid('party_id').references(() => parties.id, { onDelete: 'set null' }),
    customerName: varchar('customer_name', { length: 255 }),
    customerPhone: varchar('customer_phone', { length: 20 }),
    shipmentAddress: jsonb('shipment_address').$type<Address>(),
    shipmentPostalCode: varchar('shipment_postal_code', { length: 20 }).generatedAlwaysAs(
      (): SQL => addressPart(orders.shipmentAddress, 'postalCode'),
    ),
    subtotal: bigint('subtotal', { mode: 'bigint' }).notNull().default(0n),
    taxAmount: bigint('tax_amount', { mode: 'bigint' }).notNull().default(0n),
    serviceCharge: bigint('service_charge', { mode: 'bigint' }).notNull().default(0n),
    deliveryCharge: bigint('delivery_charge', { mode: 'bigint' }).notNull().default(0n),
    discountAmount: bigint('discount_amount', { mode: 'bigint' }).notNull().default(0n),
    totalAmount: bigint('total_amount', { mode: 'bigint' }).notNull().default(0n),
    refundDueAmount: bigint('refund_due_amount', { mode: 'bigint' }).notNull().default(0n),
    currencyCode: varchar('currency_code', { length: 3 }).notNull(),
    exchangeRate: jsonb('exchange_ratio').$type<ExchangeRatio>().notNull().default(UNIT_EXCHANGE_RATIO),
    notes: text('notes'),
    placedAt: timestamp('placed_at', { withTimezone: true }).defaultNow().notNull(),
    fulfilledAt: timestamp('fulfilled_at', { withTimezone: true }),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    cancelledByCustomer: boolean('cancelled_by_customer'),
    paymentIntentId: uuid('payment_intent_id'),
    needsReview: boolean('needs_review').notNull().default(false),
    checkoutId: uuid('checkout_id').references(() => checkouts.id, { onDelete: 'set null' }),
    purchaseOrderId: uuid('purchase_order_id').references(() => purchaseOrders.id, { onDelete: 'restrict' }),
    salesOrganizationId: uuid('sales_organization_id'),
    distributionChannelId: uuid('distribution_channel_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_orders_org_number').on(table.organizationId, table.orderNumber),
    unique('uq_orders_payment_intent').on(table.paymentIntentId, table.siteId),
    index('idx_orders_party').on(table.organizationId, table.partyId),
    index('idx_orders_site').on(table.organizationId, table.siteId),
    index('idx_orders_status').on(table.status),
    index('idx_orders_checkout').on(table.checkoutId),
    index('idx_orders_sales_org').on(table.salesOrganizationId, table.distributionChannelId),
    unique('uq_orders_purchase_order').on(table.purchaseOrderId),
    check(
      'orders_exchange_ratio_chk',
      sql`(${table.exchangeRate}->>'fromUnits')::int > 0 and (${table.exchangeRate}->>'toUnits')::int > 0`,
    ),
    check(
      'orders_b2b_chk',
      sql`(${table.type}::text = 'B2B') = (${table.purchaseOrderId} is not null) and (${table.type}::text = 'B2B') = (${table.channel}::text = 'PURCHASE_ORDER') and (${table.type}::text = 'B2B') = (${table.paymentStatus} is null)`,
    ),
    check('orders_refund_due_chk', sql`${table.refundDueAmount} >= 0`),
    ...siteDocumentPolicies(),
  ],
);

export type Order = typeof orders.$inferSelect;
export type NewOrder = typeof orders.$inferInsert;

export const orderItems = commerceSchema.table(
  'order_items',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    offeringId: uuid('offering_id').references(() => offerings.id, { onDelete: 'set null' }),
    offeringVariantId: uuid('offering_variant_id').references(() => offeringVariants.id, { onDelete: 'set null' }),
    purchaseOrderItemId: uuid('purchase_order_item_id').references(() => purchaseOrderItems.id, {
      onDelete: 'restrict',
    }),
    name: varchar('name', { length: 500 }).notNull(),
    code: varchar('code', { length: 200 }),
    // In the item's stock unit on a B2B line, whole units of the offering on a shop line
    quantity: decimal('quantity', { precision: 12, scale: 3, mode: 'number' }).notNull().default(1),
    deliveredQuantity: decimal('delivered_quantity', { precision: 12, scale: 3, mode: 'number' }).notNull().default(0),
    cancelledQuantity: decimal('cancelled_quantity', { precision: 12, scale: 3, mode: 'number' }).notNull().default(0),
    unitPrice: bigint('unit_price', { mode: 'bigint' }).notNull(),
    taxRate: decimal('tax_rate', { precision: 5, scale: 2, mode: 'number' }).notNull(),
    taxAmount: bigint('tax_amount', { mode: 'bigint' }).notNull(),
    subtotal: bigint('subtotal', { mode: 'bigint' }).notNull(),
    total: bigint('total', { mode: 'bigint' }).notNull(),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_order_items_order').on(table.orderId),
    index('idx_order_items_variant').on(table.offeringVariantId),
    index('idx_order_items_offering').on(table.offeringId),
    unique('uq_order_items_purchase_order_item').on(table.purchaseOrderItemId),
  ],
);

export type OrderItem = typeof orderItems.$inferSelect;
export type NewOrderItem = typeof orderItems.$inferInsert;
