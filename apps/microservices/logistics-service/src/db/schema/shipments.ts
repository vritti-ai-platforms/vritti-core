import type { Address } from '@vritti/api-sdk/address';
import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  bigint,
  char,
  index,
  integer,
  jsonb,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { logisticsAccountModeEnum, shipmentPaymentModeEnum, shipmentStatusEnum } from './enums';
import { logisticsSchema } from './logistics-schema';

// An address as it was sent to the provider, kept on the shipment so a later edit of the site or the customer
// never changes what was booked
export interface ShipmentAddress {
  name: string;
  phone: string;
  address: CourierAddress;
}

// An address a courier can collect from or deliver to: the address standard's parts with a city, region and postal code
export type CourierAddress = Address & { city: string; region: string; postalCode: string };

export interface ShipmentItem {
  name: string;
  sku?: string;
  quantity: number;
  // Unit price in the shipment's currency, in minor units
  price: number;
  commodityCode?: string;
}

// One parcel booked with a logistics provider
export const shipments = logisticsSchema.table(
  'shipments',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    legalEntityId: uuid('legal_entity_id'),
    siteId: uuid('site_id'),
    // The organization's account at the provider, a row of core's logistics_provider_accounts. No foreign key: the
    // row lives in core's schema
    accountId: uuid('account_id').notNull(),
    providerCode: varchar('provider_code', { length: 100 }).notNull(),
    mode: logisticsAccountModeEnum('mode').notNull(),
    // What is being shipped, as the caller names it. Opaque to logistics: it is handed back on every event so the
    // owner can act on it
    referenceType: varchar('reference_type', { length: 100 }).notNull(),
    referenceId: varchar('reference_id', { length: 200 }).notNull(),
    // The record this shipment carries, as a uuid for the caller to look its shipments up by: a commerce order
    // today. No foreign key: the row lives in the caller's service
    targetId: uuid('target_id'),
    idempotencyKey: varchar('idempotency_key', { length: 100 }).notNull(),
    clientOrderId: varchar('client_order_id', { length: 100 }),
    status: shipmentStatusEnum('status').notNull().default('PICKUP_PENDING'),
    // When the provider says the parcel reached that status, so an update that arrives late never moves it back
    statusAt: timestamp('status_at', { withTimezone: true }),
    // The provider's own latest status code, as received
    providerStatus: varchar('provider_status', { length: 100 }),
    // The provider's tracking number
    awbNumber: varchar('awb_number', { length: 100 }),
    // The provider's own id for the booking, when it issues one besides the tracking number
    providerOrderId: varchar('provider_order_id', { length: 100 }),
    paymentMode: shipmentPaymentModeEnum('payment_mode').notNull(),
    // Amounts in minor units
    codAmount: bigint('cod_amount', { mode: 'bigint' }).notNull().default(sql`0`),
    declaredValue: bigint('declared_value', { mode: 'bigint' }).notNull(),
    currency: char('currency', { length: 3 }).notNull(),
    chargeAmount: bigint('charge_amount', { mode: 'bigint' }),
    chargeTaxAmount: bigint('charge_tax_amount', { mode: 'bigint' }),
    weightGrams: integer('weight_grams').notNull(),
    lengthCm: integer('length_cm'),
    widthCm: integer('width_cm'),
    heightCm: integer('height_cm'),
    pickupAddress: jsonb('pickup_address').$type<ShipmentAddress>().notNull(),
    deliveryAddress: jsonb('delivery_address').$type<ShipmentAddress>().notNull(),
    // Where an undelivered parcel goes back to
    returnAddress: jsonb('return_address').$type<ShipmentAddress>().notNull(),
    items: jsonb('items').$type<ShipmentItem[]>().notNull(),
    labelUrl: varchar('label_url', { length: 2048 }),
    trackingUrl: varchar('tracking_url', { length: 2048 }),
    // What the provider said when the parcel was booked, beyond the booking itself: its pickup request, say
    remarks: text('remarks'),
    metadata: jsonb('metadata').$type<Record<string, string>>(),
    expectedDeliveryAt: timestamp('expected_delivery_at', { withTimezone: true }),
    bookedAt: timestamp('booked_at', { withTimezone: true }),
    pickedUpAt: timestamp('picked_up_at', { withTimezone: true }),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_shipments_org_idempotency_key').on(table.organizationId, table.idempotencyKey),
    // One shipment per tracking number within an account, so a webhook or a tracking read can only land on one
    uniqueIndex('uq_shipments_account_awb').on(table.accountId, table.awbNumber).where(sql`awb_number IS NOT NULL`),
    index('idx_shipments_org_status').on(table.organizationId, table.status),
    index('idx_shipments_reference').on(table.organizationId, table.referenceType, table.referenceId),
    index('idx_shipments_target').on(table.organizationId, table.targetId),
    index('idx_shipments_account').on(table.accountId),
    orgIsolationPolicy(),
  ],
);

export type Shipment = typeof shipments.$inferSelect;
export type NewShipment = typeof shipments.$inferInsert;
