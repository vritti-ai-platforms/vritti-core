import { and, eq, exists, inArray, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type AnyPgColumn,
  boolean,
  check,
  codeCheck,
  decimal,
  index,
  integer,
  pgPolicy,
  QueryBuilder,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { inventoryItems } from './inventory-items';
import { parties } from './parties';
import { requestMayAddSupplierItems } from './purchasing-org-supplier-settings';
import { uom } from './uom';

export const suppliers = commerceSchema.table(
  'suppliers',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    partyId: uuid('party_id')
      .notNull()
      .references(() => parties.id),
    code: varchar('code', { length: 100 }).notNull(),
    notes: varchar('notes', { length: 500 }),
    purchasingBlocked: boolean('purchasing_blocked').notNull().default(false),
    postingBlocked: boolean('posting_blocked').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex('uq_suppliers_org_code').on(table.organizationId, table.code),
    codeCheck('suppliers_code_chk', table.code),
    uniqueIndex('uq_suppliers_org_party').on(table.organizationId, table.partyId),
    unique('uq_suppliers_id_party').on(table.id, table.partyId),
    index('idx_suppliers_party').on(table.partyId),
    orgIsolationPolicy(),
  ],
);

export type Supplier = typeof suppliers.$inferSelect;
export type NewSupplier = typeof suppliers.$inferInsert;

export const supplierItems = commerceSchema.table(
  'supplier_items',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    supplierId: uuid('supplier_id')
      .notNull()
      .references(() => suppliers.id, { onDelete: 'cascade' }),
    inventoryItemId: uuid('inventory_item_id')
      .notNull()
      .references(() => inventoryItems.id, { onDelete: 'cascade' }),
    supplierItemCode: varchar('supplier_item_code', { length: 100 }),
    // What the supplier calls the item on its documents; purchase orders print it instead of the item's own name
    supplierItemName: varchar('supplier_item_name', { length: 255 }),
    // The least the supplier sells of the item per order, in the supplier item's unit
    minOrderQuantity: decimal('min_order_quantity', { precision: 12, scale: 3, mode: 'number' }),
    // Days from order to delivery; every site of the item follows it unless the site overrides it
    defaultLeadTimeDays: integer('default_lead_time_days'),
    uomId: uuid('uom_id')
      .notNull()
      .references(() => uom.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex('uq_supplier_items_supplier_item_uom').on(table.supplierId, table.inventoryItemId, table.uomId),
    check('supplier_items_default_lead_time_chk', sql`${table.defaultLeadTimeDays} between 0 and 365`),
    index('idx_supplier_items_supplier').on(table.supplierId),
    orgIsolationPolicy(),
    // Lets a purchasing org add supplier items only while the organization allows it
    pgPolicy('purchasing_org_insert', { as: 'restrictive', for: 'insert', withCheck: requestMayAddSupplierItems() }),
  ],
);

export type SupplierItem = typeof supplierItems.$inferSelect;
export type NewSupplierItem = typeof supplierItems.$inferInsert;

// Whether the organization has set the item, or any of the items, up as one of the supplier's items, in any unit — what a
// site whose rules require supplier items buys it by
export function hasSupplierItem(
  supplierId: AnyPgColumn | string,
  inventoryItemId: AnyPgColumn | string | string[],
): SQL {
  return exists(
    new QueryBuilder()
      .select({ one: sql`1` })
      .from(supplierItems)
      .where(
        and(
          eq(supplierItems.supplierId, supplierId),
          Array.isArray(inventoryItemId)
            ? inArray(supplierItems.inventoryItemId, inventoryItemId)
            : eq(supplierItems.inventoryItemId, inventoryItemId),
        ),
      ),
  );
}

// The units each supplier sells each item in, as the organization set them up, to join beside a supplier on an item and
// read through a select's additionalKeys as soldUomIds
export const supplierSoldUoms = new QueryBuilder()
  .select({
    soldSupplierId: sql<string>`${supplierItems.supplierId}`.as('sold_supplier_id'),
    soldInventoryItemId: sql<string>`${supplierItems.inventoryItemId}`.as('sold_inventory_item_id'),
    soldUomIds: sql<string[]>`array_agg(${supplierItems.uomId}::text)`.as('sold_uom_ids'),
  })
  .from(supplierItems)
  .groupBy(supplierItems.supplierId, supplierItems.inventoryItemId)
  .as('supplier_sold_uoms');
