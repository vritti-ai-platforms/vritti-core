import { sql } from '@vritti/api-sdk/drizzle-orm';
import { boolean, check, decimal, index, integer, timestamp, uniqueIndex, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import {
  organizationIdColumn,
  purchasingOrganizationIdColumn,
  purchasingOrgOwnedPolicies,
  siteStratum,
} from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { supplierItems } from './suppliers';

export const supplierItemPurchasingData = commerceSchema.table(
  'supplier_item_purchasing_data',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    purchasingOrganizationId: purchasingOrganizationIdColumn().notNull(),
    // NULL = every site of the purchasing org; a site's own row overrides it there, field by field
    siteId: uuid('site_id'),
    supplierItemId: uuid('supplier_item_id')
      .notNull()
      .references(() => supplierItems.id, { onDelete: 'cascade' }),
    leadTimeDays: integer('lead_time_days'),
    minOrderQuantity: decimal('min_order_quantity', { precision: 12, scale: 3, mode: 'number' }),
    // The step the supplier sells the item in, in the supplier item's unit: an order is a whole number of these
    orderMultiple: decimal('order_multiple', { precision: 12, scale: 3, mode: 'number' }),
    // How much less than ordered still completes a delivery, null for the supplier's own
    underDeliveryTolerancePct: decimal('under_delivery_tolerance_pct', { precision: 5, scale: 2, mode: 'number' }),
    // How much more than ordered is accepted: a percentage, or any quantity; neither for the supplier's own
    overDeliveryTolerancePct: decimal('over_delivery_tolerance_pct', { precision: 5, scale: 2, mode: 'number' }),
    unlimitedOverDelivery: boolean('unlimited_over_delivery').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex('uq_supplier_item_purchasing_data_item').on(
      table.supplierItemId,
      table.purchasingOrganizationId,
      siteStratum(table.siteId),
    ),
    index('idx_supplier_item_purchasing_data_site').on(table.siteId),
    index('idx_supplier_item_purchasing_data_purchasing_org').on(table.purchasingOrganizationId),
    check('supplier_item_purchasing_data_lead_time_chk', sql`${table.leadTimeDays} between 0 and 365`),
    check('supplier_item_purchasing_data_min_order_chk', sql`${table.minOrderQuantity} > 0`),
    check('supplier_item_purchasing_data_order_multiple_chk', sql`${table.orderMultiple} > 0`),
    check(
      'supplier_item_purchasing_data_under_delivery_chk',
      sql`${table.underDeliveryTolerancePct} between 0 and 100`,
    ),
    check(
      'supplier_item_purchasing_data_over_delivery_chk',
      sql`${table.overDeliveryTolerancePct} >= 0 and not (${table.unlimitedOverDelivery} and ${table.overDeliveryTolerancePct} is not null)`,
    ),
    ...purchasingOrgOwnedPolicies({ siteRows: true, siteWrites: true }),
  ],
);

export type SupplierItemPurchasingData = typeof supplierItemPurchasingData.$inferSelect;
export type NewSupplierItemPurchasingData = typeof supplierItemPurchasingData.$inferInsert;
