import { sql } from '@vritti/api-sdk/drizzle-orm';
import { check, date, decimal, index, timestamp, unique, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, scopeFromOwnerPolicies } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { purchaseItemAllocations } from './purchase-item-allocations';
import { purchaseOrderItems, purchaseOrders } from './purchase-orders';

export const purchaseOrderScheduleLines = commerceSchema.table(
  'purchase_order_schedule_lines',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    purchaseOrderItemId: uuid('purchase_order_item_id')
      .notNull()
      .references(() => purchaseOrderItems.id, { onDelete: 'cascade' }),
    purchaseItemAllocationId: uuid('purchase_item_allocation_id').references(() => purchaseItemAllocations.id, {
      onDelete: 'restrict',
    }),
    deliveryDate: date('delivery_date', { mode: 'string' }).notNull(),
    uomQty: decimal('uom_qty', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    primaryUomQty: decimal('primary_uom_qty', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    cancelledPrimaryQty: decimal('cancelled_primary_qty', { precision: 12, scale: 3, mode: 'number' })
      .notNull()
      .default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_purchase_order_schedule_lines_item_allocation')
      .on(table.purchaseOrderItemId, table.purchaseItemAllocationId)
      .nullsNotDistinct(),
    index('idx_purchase_order_schedule_lines_allocation').on(table.purchaseItemAllocationId),
    index('idx_purchase_order_schedule_lines_item').on(table.purchaseOrderItemId),
    check(
      'purchase_order_schedule_lines_qty_chk',
      sql`${table.primaryUomQty} > 0 AND ${table.uomQty} > 0 AND ${table.cancelledPrimaryQty} BETWEEN 0 AND ${table.primaryUomQty}`,
    ),
    ...scopeFromOwnerPolicies({
      owner: purchaseOrders,
      fk: table.purchaseOrderItemId,
      through: [{ table: purchaseOrderItems, fk: (items) => items.purchaseOrderId }],
      ownerIs: 'siteDocumentWithPurchasingOrgGrouped',
    }),
  ],
);

export type PurchaseOrderScheduleLine = typeof purchaseOrderScheduleLines.$inferSelect;
export type NewPurchaseOrderScheduleLine = typeof purchaseOrderScheduleLines.$inferInsert;
