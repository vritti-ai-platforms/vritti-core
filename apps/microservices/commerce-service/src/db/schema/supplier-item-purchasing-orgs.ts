import { sql } from '@vritti/api-sdk/drizzle-orm';
import { check, decimal, index, integer, timestamp, uniqueIndex, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import {
  organizationIdColumn,
  purchasingOrganizationIdColumn,
  purchasingOrgOwnedPolicies,
  siteStratum,
} from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { supplierItems } from './suppliers';

export const supplierItemPurchasingOrgs = commerceSchema.table(
  'supplier_item_purchasing_orgs',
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
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex('uq_supplier_item_purchasing_orgs_item').on(
      table.supplierItemId,
      table.purchasingOrganizationId,
      siteStratum(table.siteId),
    ),
    index('idx_supplier_item_purchasing_orgs_site').on(table.siteId),
    index('idx_supplier_item_purchasing_orgs_purchasing_org').on(table.purchasingOrganizationId),
    check('supplier_item_purchasing_orgs_lead_time_chk', sql`${table.leadTimeDays} between 0 and 365`),
    check('supplier_item_purchasing_orgs_min_order_chk', sql`${table.minOrderQuantity} > 0`),
    ...purchasingOrgOwnedPolicies({ siteRows: true }),
  ],
);

export type SupplierItemPurchasingOrg = typeof supplierItemPurchasingOrgs.$inferSelect;
export type NewSupplierItemPurchasingOrg = typeof supplierItemPurchasingOrgs.$inferInsert;
