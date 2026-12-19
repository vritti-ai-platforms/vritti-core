import { sql } from '@vritti/api-sdk/drizzle-orm';
import { boolean, check, decimal, index, integer, timestamp, unique, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import {
  organizationIdColumn,
  scopeFromOwnerPolicies,
  siteDocumentColumns,
  siteDocumentPolicies,
} from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { inventoryItems } from './inventory-items';
import { locations } from './locations';
import { orderDeliveries } from './order-deliveries';
import { orderItemQuantAllocations, orderItems, orders } from './orders';
import { packagingTypes } from './packaging-types';

export const orderPackages = commerceSchema.table(
  'order_packages',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    ...siteDocumentColumns(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    sequence: integer('sequence').notNull(),
    packagingTypeId: uuid('packaging_type_id').references(() => packagingTypes.id, { onDelete: 'set null' }),
    length: decimal('length', { precision: 12, scale: 3, mode: 'number' }),
    width: decimal('width', { precision: 12, scale: 3, mode: 'number' }),
    height: decimal('height', { precision: 12, scale: 3, mode: 'number' }),
    weightGrams: integer('weight_grams'),
    sealedAt: timestamp('sealed_at', { withTimezone: true }),
    shippingLocationId: uuid('shipping_location_id').references(() => locations.id),
    // The delivery a B2B order's package left in; empty while it is being packed, and on a shop order
    orderDeliveryId: uuid('order_delivery_id').references(() => orderDeliveries.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_order_packages_order_sequence').on(table.orderId, table.sequence),
    check(
      'order_packages_measures_chk',
      sql`(${table.length} IS NULL OR ${table.length} > 0)
        AND (${table.width} IS NULL OR ${table.width} > 0)
        AND (${table.height} IS NULL OR ${table.height} > 0)
        AND (${table.weightGrams} IS NULL OR ${table.weightGrams} > 0)`,
    ),
    check('order_packages_sealed_chk', sql`${table.sealedAt} IS NULL OR ${table.weightGrams} IS NOT NULL`),
    index('idx_order_packages_order').on(table.organizationId, table.orderId),
    ...siteDocumentPolicies(),
  ],
);

export type OrderPackage = typeof orderPackages.$inferSelect;
export type NewOrderPackage = typeof orderPackages.$inferInsert;

export const orderPackageInventoryItems = commerceSchema.table(
  'order_package_inventory_items',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    orderPackageId: uuid('order_package_id')
      .notNull()
      .references(() => orderPackages.id, { onDelete: 'cascade' }),
    inventoryItemId: uuid('inventory_item_id')
      .notNull()
      .references(() => inventoryItems.id),
    quantity: decimal('quantity', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    fromType: boolean('from_type').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('uq_order_package_inventory_items_package_item').on(table.orderPackageId, table.inventoryItemId),
    check('order_package_inventory_items_quantity_chk', sql`${table.quantity} > 0`),
    ...scopeFromOwnerPolicies({ owner: orderPackages, fk: table.orderPackageId }),
  ],
);

export type OrderPackageInventoryItem = typeof orderPackageInventoryItems.$inferSelect;
export type NewOrderPackageInventoryItem = typeof orderPackageInventoryItems.$inferInsert;

export const orderPackageItems = commerceSchema.table(
  'order_package_items',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    orderPackageId: uuid('order_package_id')
      .notNull()
      .references(() => orderPackages.id, { onDelete: 'cascade' }),
    orderItemId: uuid('order_item_id')
      .notNull()
      .references(() => orderItems.id, { onDelete: 'cascade' }),
    allocationId: uuid('allocation_id')
      .notNull()
      .references(() => orderItemQuantAllocations.id, { onDelete: 'cascade' }),
    quantity: decimal('quantity', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('uq_order_package_items_package_allocation').on(table.orderPackageId, table.allocationId),
    check('order_package_items_quantity_chk', sql`${table.quantity} > 0`),
    index('idx_order_package_items_allocation').on(table.allocationId),
    ...scopeFromOwnerPolicies({ owner: orderPackages, fk: table.orderPackageId }),
  ],
);

export type OrderPackageItem = typeof orderPackageItems.$inferSelect;
export type NewOrderPackageItem = typeof orderPackageItems.$inferInsert;
