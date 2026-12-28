import { sql } from '@vritti/api-sdk/drizzle-orm';
import { type AnyPgColumn, decimal, index, integer, timestamp, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { deliveryPackageMaterials } from './delivery-packages';
import { inventoryItemQuants } from './inventory-item-quants';
import { inventoryItemSerials } from './inventory-item-serials';
import { inventoryItems } from './inventory-items';
import { outboundDeliveries, outboundDeliveryItems } from './outbound-deliveries';

export const deliveryAllocations = commerceSchema.table(
  'delivery_allocations',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    outboundDeliveryId: uuid('outbound_delivery_id')
      .notNull()
      .references(() => outboundDeliveries.id, { onDelete: 'cascade' }),
    outboundDeliveryItemId: uuid('outbound_delivery_item_id').references(() => outboundDeliveryItems.id, {
      onDelete: 'cascade',
    }),
    inventoryItemId: uuid('inventory_item_id')
      .notNull()
      .references(() => inventoryItems.id),
    quantId: uuid('quant_id')
      .notNull()
      .references(() => inventoryItemQuants.id),
    quantity: decimal('quantity', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    packQty: integer('pack_qty'),
    serialId: uuid('serial_id').references(() => inventoryItemSerials.id),
    packedAt: timestamp('packed_at', { withTimezone: true }),
    issuedAt: timestamp('issued_at', { withTimezone: true }),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    deliveryPackageMaterialId: uuid('delivery_package_material_id').references(
      (): AnyPgColumn => deliveryPackageMaterials.id,
    ),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_delivery_allocations_delivery').on(table.outboundDeliveryId),
    index('idx_delivery_allocations_item').on(table.outboundDeliveryItemId),
    index('idx_delivery_allocations_package_material').on(table.deliveryPackageMaterialId),
    orgIsolationPolicy(),
  ],
);

export type DeliveryAllocation = typeof deliveryAllocations.$inferSelect;
export type NewDeliveryAllocation = typeof deliveryAllocations.$inferInsert;
