import { sql } from '@vritti/api-sdk/drizzle-orm';
import { boolean, check, date, index, timestamp, unique, uniqueIndex, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import {
  organizationIdColumn,
  purchasingOrganizationIdColumn,
  siteDocumentColumns,
  siteDocumentPolicies,
} from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { inventoryItems } from './inventory-items';
import { supplierItems } from './suppliers';

export const supplierSiteItems = commerceSchema.table(
  'supplier_site_items',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    ...siteDocumentColumns(),
    purchasingOrganizationId: purchasingOrganizationIdColumn().notNull(),
    supplierItemId: uuid('supplier_item_id')
      .notNull()
      .references(() => supplierItems.id, { onDelete: 'cascade' }),
    inventoryItemId: uuid('inventory_item_id')
      .notNull()
      .references(() => inventoryItems.id, { onDelete: 'cascade' }),
    isPreferred: boolean('is_preferred').notNull().default(false),
    isBlocked: boolean('is_blocked').notNull().default(false),
    validFrom: date('valid_from', { mode: 'string' }),
    validTo: date('valid_to', { mode: 'string' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_supplier_site_items').on(table.supplierItemId, table.siteId),
    uniqueIndex('uq_supplier_site_items_preferred')
      .on(table.inventoryItemId, table.siteId)
      .where(sql`is_preferred = true`),
    index('idx_supplier_site_items_site').on(table.siteId),
    index('idx_supplier_site_items_item').on(table.inventoryItemId),
    index('idx_supplier_site_items_le').on(table.legalEntityId),
    index('idx_supplier_site_items_purchasing_org').on(table.purchasingOrganizationId),
    check(
      'supplier_site_items_validity_chk',
      sql`${table.validTo} IS NULL OR ${table.validFrom} IS NULL OR ${table.validTo} >= ${table.validFrom}`,
    ),
    ...siteDocumentPolicies({ purchasingOrgWritesOnly: true }),
  ],
);

export type SupplierSiteItem = typeof supplierSiteItems.$inferSelect;
export type NewSupplierSiteItem = typeof supplierSiteItems.$inferInsert;
