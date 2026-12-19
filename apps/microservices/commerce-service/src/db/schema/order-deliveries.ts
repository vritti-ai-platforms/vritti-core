import { sql } from '@vritti/api-sdk/drizzle-orm';
import { check, date, index, timestamp, unique, uuid, varchar } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, siteDocumentColumns, siteDocumentPolicies } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { orders } from './orders';

export const orderDeliveries = commerceSchema.table(
  'order_deliveries',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    ...siteDocumentColumns(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'restrict' }),
    deliveryNumber: varchar('delivery_number', { length: 50 }).notNull(),
    handedOverAt: timestamp('handed_over_at', { withTimezone: true }).notNull(),
    logisticsShipmentId: uuid('logistics_shipment_id'),
    reversedAt: timestamp('reversed_at', { withTimezone: true }),
    transportDocumentName: varchar('transport_document_name', { length: 100 }),
    transportDocumentNumber: varchar('transport_document_number', { length: 100 }),
    transportDocumentDate: date('transport_document_date', { mode: 'string' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('uq_order_deliveries_org_number').on(table.organizationId, table.deliveryNumber),
    unique('uq_order_deliveries_logistics_shipment').on(table.logisticsShipmentId),
    index('idx_order_deliveries_order').on(table.orderId),
    check(
      'order_deliveries_transport_document_chk',
      sql`(${table.transportDocumentName} is null) = (${table.transportDocumentNumber} is null) and (${table.transportDocumentNumber} is null) = (${table.transportDocumentDate} is null)`,
    ),
    ...siteDocumentPolicies(),
  ],
);

export type OrderDelivery = typeof orderDeliveries.$inferSelect;
export type NewOrderDelivery = typeof orderDeliveries.$inferInsert;
