import { inArray, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  boolean,
  check,
  codeCheck,
  decimal,
  index,
  integer,
  pgPolicy,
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
    supplyingSiteId: uuid('supplying_site_id'),
    notes: varchar('notes', { length: 500 }),
    purchasingBlocked: boolean('purchasing_blocked').notNull().default(false),
    postingBlocked: boolean('posting_blocked').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    // What it may bill besides goods of its own: a carrier the freight, a customs agent the customs, an insurer the
    // insurance
    isCarrier: boolean('is_carrier').notNull().default(false),
    isCustomsAgent: boolean('is_customs_agent').notNull().default(false),
    isInsurer: boolean('is_insurer').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex('uq_suppliers_org_code').on(table.organizationId, table.code),
    codeCheck('suppliers_code_chk', table.code),
    uniqueIndex('uq_suppliers_org_party')
      .on(table.organizationId, table.partyId)
      .where(sql`${table.supplyingSiteId} IS NULL`),
    uniqueIndex('uq_suppliers_org_supplying_site')
      .on(table.organizationId, table.supplyingSiteId)
      .where(sql`${table.supplyingSiteId} IS NOT NULL`),
    unique('uq_suppliers_id_party').on(table.id, table.partyId),
    index('idx_suppliers_party').on(table.partyId),
    check(
      'suppliers_site_bills_no_delivery_chk',
      sql`${table.supplyingSiteId} is null or not (${table.isCarrier} or ${table.isCustomsAgent} or ${table.isInsurer})`,
    ),
    orgIsolationPolicy(),
  ],
);

export type Supplier = typeof suppliers.$inferSelect;
export type NewSupplier = typeof suppliers.$inferInsert;

export const SupplierKindValues = {
  EXTERNAL: 'EXTERNAL',
  INTERNAL: 'INTERNAL',
} as const;
export type SupplierKind = (typeof SupplierKindValues)[keyof typeof SupplierKindValues];

// Whether the supplier is of one of the kinds: internal when it supplies from one of our sites, external otherwise
export function supplierKindIn(kinds: string[]): SQL {
  return inArray(
    sql`CASE WHEN ${suppliers.supplyingSiteId} IS NULL THEN ${SupplierKindValues.EXTERNAL} ELSE ${SupplierKindValues.INTERNAL} END`,
    kinds,
  );
}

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
    originCountryCode: varchar('origin_country_code', { length: 2 }),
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
