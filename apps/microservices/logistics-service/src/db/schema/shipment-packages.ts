import { sql } from '@vritti/api-sdk/drizzle-orm';
import { index, integer, timestamp, unique, uuid, varchar } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { shipmentStatusEnum } from './enums';
import { logisticsSchema } from './logistics-schema';
import { shipments } from './shipments';

export const shipmentPackages = logisticsSchema.table(
  'shipment_packages',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    shipmentId: uuid('shipment_id')
      .notNull()
      .references(() => shipments.id, { onDelete: 'cascade' }),
    // The caller's own package, a commerce order package today. No foreign key: the row lives in the caller's service
    packageId: uuid('package_id').notNull(),
    // The package's place among the record's packages, as the caller numbers them
    sequence: integer('sequence').notNull(),
    // The provider's tracking number for this package; the shipment's own when it carries a single package
    awbNumber: varchar('awb_number', { length: 100 }),
    status: shipmentStatusEnum('status').notNull().default('PICKUP_PENDING'),
    statusAt: timestamp('status_at', { withTimezone: true }),
    weightGrams: integer('weight_grams').notNull(),
    lengthCm: integer('length_cm'),
    widthCm: integer('width_cm'),
    heightCm: integer('height_cm'),
    // The greater of the weighed and the volumetric weight: what the provider prices the package on
    chargedWeightGrams: integer('charged_weight_grams').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_shipment_packages_shipment_package').on(table.shipmentId, table.packageId),
    index('idx_shipment_packages_shipment').on(table.shipmentId),
    index('idx_shipment_packages_awb').on(table.awbNumber).where(sql`awb_number IS NOT NULL`),
    orgIsolationPolicy(),
  ],
);

export type ShipmentPackage = typeof shipmentPackages.$inferSelect;
export type NewShipmentPackage = typeof shipmentPackages.$inferInsert;
