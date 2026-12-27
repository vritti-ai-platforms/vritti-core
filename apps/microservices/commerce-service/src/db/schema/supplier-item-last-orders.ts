import { sql } from '@vritti/api-sdk/drizzle-orm';
import { index, timestamp, uniqueIndex, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import {
  organizationIdColumn,
  purchasingOrganizationIdColumn,
  purchasingOrgOwnedPolicies,
} from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { inventoryItemMrps, mrpStratum } from './inventory-item-mrps';
import { purchaseOrderItems } from './purchase-orders';
import { supplierItems } from './suppliers';

export const supplierItemLastOrders = commerceSchema.table(
  'supplier_item_last_orders',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    purchasingOrganizationId: purchasingOrganizationIdColumn().notNull(),
    siteId: uuid('site_id').notNull(),
    supplierItemId: uuid('supplier_item_id')
      .notNull()
      .references(() => supplierItems.id, { onDelete: 'cascade' }),
    mrpId: uuid('mrp_id').references(() => inventoryItemMrps.id, { onDelete: 'cascade' }),
    purchaseOrderItemId: uuid('purchase_order_item_id')
      .notNull()
      .references(() => purchaseOrderItems.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex('uq_supplier_item_last_orders_item_mrp').on(
      table.supplierItemId,
      table.purchasingOrganizationId,
      table.siteId,
      mrpStratum(table.mrpId),
    ),
    index('idx_supplier_item_last_orders_site').on(table.siteId),
    index('idx_supplier_item_last_orders_purchasing_org').on(table.purchasingOrganizationId),
    index('idx_supplier_item_last_orders_line').on(table.purchaseOrderItemId),
    index('idx_supplier_item_last_orders_mrp').on(table.mrpId),
    ...purchasingOrgOwnedPolicies({ siteRows: true, siteWrites: true }),
  ],
);

export type SupplierItemLastOrder = typeof supplierItemLastOrders.$inferSelect;
export type NewSupplierItemLastOrder = typeof supplierItemLastOrders.$inferInsert;
