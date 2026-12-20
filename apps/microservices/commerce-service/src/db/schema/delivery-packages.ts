import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type AnyPgColumn,
  boolean,
  check,
  decimal,
  index,
  integer,
  timestamp,
  unique,
  uuid,
} from '@vritti/api-sdk/drizzle-pg-core';
import {
  organizationIdColumn,
  scopeFromOwnerPolicies,
  siteDocumentColumns,
  siteDocumentPolicies,
} from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { deliveryAllocations } from './delivery-allocations';
import { inventoryItems } from './inventory-items';
import { locations } from './locations';
import { outboundDeliveries, outboundDeliveryItems } from './outbound-deliveries';
import { packagingTypes } from './packaging-types';

export const deliveryPackages = commerceSchema.table(
  'delivery_packages',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    ...siteDocumentColumns(),
    outboundDeliveryId: uuid('outbound_delivery_id')
      .notNull()
      .references(() => outboundDeliveries.id, { onDelete: 'cascade' }),
    sequence: integer('sequence').notNull(),
    packagingTypeId: uuid('packaging_type_id').references(() => packagingTypes.id, { onDelete: 'set null' }),
    length: decimal('length', { precision: 12, scale: 3, mode: 'number' }),
    width: decimal('width', { precision: 12, scale: 3, mode: 'number' }),
    height: decimal('height', { precision: 12, scale: 3, mode: 'number' }),
    weightGrams: integer('weight_grams'),
    sealedAt: timestamp('sealed_at', { withTimezone: true }),
    shippingLocationId: uuid('shipping_location_id').references(() => locations.id),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_delivery_packages_delivery_sequence').on(table.outboundDeliveryId, table.sequence),
    check(
      'delivery_packages_measures_chk',
      sql`(${table.length} IS NULL OR ${table.length} > 0)
        AND (${table.width} IS NULL OR ${table.width} > 0)
        AND (${table.height} IS NULL OR ${table.height} > 0)
        AND (${table.weightGrams} IS NULL OR ${table.weightGrams} > 0)`,
    ),
    check('delivery_packages_sealed_chk', sql`${table.sealedAt} IS NULL OR ${table.weightGrams} IS NOT NULL`),
    index('idx_delivery_packages_delivery').on(table.organizationId, table.outboundDeliveryId),
    ...siteDocumentPolicies(),
  ],
);

export type DeliveryPackage = typeof deliveryPackages.$inferSelect;
export type NewDeliveryPackage = typeof deliveryPackages.$inferInsert;

export const deliveryPackageMaterials = commerceSchema.table(
  'delivery_package_materials',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    deliveryPackageId: uuid('delivery_package_id')
      .notNull()
      .references(() => deliveryPackages.id, { onDelete: 'cascade' }),
    inventoryItemId: uuid('inventory_item_id')
      .notNull()
      .references(() => inventoryItems.id),
    quantity: decimal('quantity', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    fromType: boolean('from_type').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('uq_delivery_package_materials_package_item').on(table.deliveryPackageId, table.inventoryItemId),
    check('delivery_package_materials_quantity_chk', sql`${table.quantity} > 0`),
    ...scopeFromOwnerPolicies({ owner: deliveryPackages, fk: table.deliveryPackageId }),
  ],
);

export type DeliveryPackageMaterial = typeof deliveryPackageMaterials.$inferSelect;
export type NewDeliveryPackageMaterial = typeof deliveryPackageMaterials.$inferInsert;

export const deliveryPackageItems = commerceSchema.table(
  'delivery_package_items',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    deliveryPackageId: uuid('delivery_package_id')
      .notNull()
      .references(() => deliveryPackages.id, { onDelete: 'cascade' }),
    outboundDeliveryItemId: uuid('outbound_delivery_item_id')
      .notNull()
      .references(() => outboundDeliveryItems.id, { onDelete: 'cascade' }),
    deliveryAllocationId: uuid('delivery_allocation_id')
      .notNull()
      .references((): AnyPgColumn => deliveryAllocations.id, { onDelete: 'cascade' }),
    quantity: decimal('quantity', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('uq_delivery_package_items_package_allocation').on(table.deliveryPackageId, table.deliveryAllocationId),
    check('delivery_package_items_quantity_chk', sql`${table.quantity} > 0`),
    index('idx_delivery_package_items_allocation').on(table.deliveryAllocationId),
    index('idx_delivery_package_items_item').on(table.outboundDeliveryItemId),
    ...scopeFromOwnerPolicies({ owner: deliveryPackages, fk: table.deliveryPackageId }),
  ],
);

export type DeliveryPackageItem = typeof deliveryPackageItems.$inferSelect;
export type NewDeliveryPackageItem = typeof deliveryPackageItems.$inferInsert;
