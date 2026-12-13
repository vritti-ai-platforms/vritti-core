import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type AnyPgColumn,
  bigint,
  boolean,
  decimal,
  index,
  integer,
  jsonb,
  pgPolicy,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy, siteIdColumn } from '@vritti/workspace-scope';
import { checkouts } from './checkouts';
import { commerceSchema } from './commerce-schema';
import { customers } from './customers';
import {
  orderPaymentStatusEnum,
  orderShipmentStatusEnum,
  orderSourceEnum,
  orderStatusEnum,
  orderTypeEnum,
} from './enums';
import { inventoryItemQuants } from './inventory-item-quants';
import { inventoryItemSerials } from './inventory-item-serials';
import { inventoryItems } from './inventory-items';
import { offeringVariants } from './offering-variants';
import { offerings } from './offerings';
import { orderPackageInventoryItems } from './order-packages';
import { parties } from './parties';

// Where a delivery order goes, kept on the order as it was chosen so a later edit of the customer's saved address
// never changes it. A courier needs the city, state and pincode; an order placed before they were kept holds its
// whole address in line1 until staff fill the rest in
export interface OrderAddress {
  // Who receives it, when not the customer named on the order
  name?: string | null;
  phone?: string | null;
  line1: string;
  line2?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  country?: string | null;
}

export const orders = commerceSchema.table(
  'orders',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    siteId: siteIdColumn().notNull(),
    orderNumber: varchar('order_number', { length: 50 }).notNull(),
    type: orderTypeEnum('type').notNull(),
    channel: orderSourceEnum('channel').notNull(),
    status: orderStatusEnum('status').notNull().default('UNFULFILLED'),
    shipmentStatus: orderShipmentStatusEnum('shipment_status'),
    paymentStatus: orderPaymentStatusEnum('payment_status').notNull(),
    onHold: boolean('on_hold').notNull().default(false),
    holdReason: text('hold_reason'),
    customerId: uuid('customer_id').references(() => customers.id, { onDelete: 'set null' }),
    partyId: uuid('party_id').references(() => parties.id, { onDelete: 'set null' }),
    customerName: varchar('customer_name', { length: 255 }),
    customerPhone: varchar('customer_phone', { length: 20 }),
    shipmentAddress: jsonb('shipment_address').$type<OrderAddress>(),
    // The pincode of the shipment address, kept beside it so orders can be found by where they go
    shipmentPincode: varchar('shipment_pincode', { length: 10 }),
    subtotal: bigint('subtotal', { mode: 'bigint' }).notNull().default(0n),
    taxAmount: bigint('tax_amount', { mode: 'bigint' }).notNull().default(0n),
    serviceCharge: bigint('service_charge', { mode: 'bigint' }).notNull().default(0n),
    deliveryCharge: bigint('delivery_charge', { mode: 'bigint' }).notNull().default(0n),
    discountAmount: bigint('discount_amount', { mode: 'bigint' }).notNull().default(0n),
    totalAmount: bigint('total_amount', { mode: 'bigint' }).notNull().default(0n),
    currencyCode: varchar('currency_code', { length: 3 }).notNull(),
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
    orgIsolationPolicy(),
    pgPolicy('site_read', {
      for: 'select',
      using: sql`site_id = (select current_setting('app.site_id', true)::uuid)`,
    }),
    pgPolicy('site_write', {
      for: 'insert',
      withCheck: sql`site_id = (select current_setting('app.site_id', true)::uuid)`,
    }),
    pgPolicy('site_update', {
      for: 'update',
      using: sql`site_id = (select current_setting('app.site_id', true)::uuid)`,
    }),
    pgPolicy('site_delete', {
      for: 'delete',
      using: sql`site_id = (select current_setting('app.site_id', true)::uuid)`,
    }),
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
    name: varchar('name', { length: 500 }).notNull(),
    code: varchar('code', { length: 200 }),
    quantity: integer('quantity').notNull().default(1),
    // How many of the ordered quantity are packed to go, then handed over; less than ordered when stock ran short,
    // which makes the order partially fulfilled
    fulfilledQuantity: integer('fulfilled_quantity').notNull().default(0),
    // How many of the ordered quantity have stock set aside for them; less than ordered while stock is short
    allocatedQuantity: integer('allocated_quantity').notNull().default(0),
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
  ],
);

// The stock set aside for an order: which quant gives how much for which line. It is held from the moment the order is
// placed, moves to a shipping location when the order is packed and is taken out of stock when the order is handed
// over; cancelling the order before that frees it
export const orderItemQuantAllocations = commerceSchema.table(
  'order_item_quant_allocations',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    // The line the stock is for; empty for packaging material, which goes out with the order as a whole
    orderItemId: uuid('order_item_id').references(() => orderItems.id, { onDelete: 'cascade' }),
    inventoryItemId: uuid('inventory_item_id')
      .notNull()
      .references(() => inventoryItems.id),
    quantId: uuid('quant_id')
      .notNull()
      .references(() => inventoryItemQuants.id),
    // In the inventory item's stock unit
    quantity: decimal('quantity', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    // The unit set aside, for an item tracked by serial number; such a row holds a quantity of one
    serialId: uuid('serial_id').references(() => inventoryItemSerials.id),
    // Set once the stock is packed to go: it has moved to a shipping location for an order that is shipped, and is
    // still on hand, held for the order
    packedAt: timestamp('packed_at', { withTimezone: true }),
    // Empty while the stock is only held or packed; set once it has left the store and is taken out of stock
    issuedAt: timestamp('issued_at', { withTimezone: true }),
    // Set once whoever packs has checked the picked stock against this row; moving the row to other stock empties it
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    orderPackageInventoryItemId: uuid('order_package_inventory_item_id').references(
      (): AnyPgColumn => orderPackageInventoryItems.id,
    ),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_order_item_quant_allocations_order').on(table.orderId),
    index('idx_order_item_quant_allocations_package_material').on(table.orderPackageInventoryItemId),
    orgIsolationPolicy(),
  ],
);

export type OrderItemQuantAllocation = typeof orderItemQuantAllocations.$inferSelect;
export type NewOrderItemQuantAllocation = typeof orderItemQuantAllocations.$inferInsert;

export type OrderItem = typeof orderItems.$inferSelect;
export type NewOrderItem = typeof orderItems.$inferInsert;
