import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  boolean,
  check,
  codeCheck,
  decimal,
  index,
  timestamp,
  unique,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { inventoryItems } from './inventory-items';

export const packagingTypes = commerceSchema.table(
  'packaging_types',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    code: varchar('code', { length: 50 }).notNull(),
    name: varchar('name', { length: 100 }).notNull(),
    length: decimal('length', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    width: decimal('width', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    height: decimal('height', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_packaging_types_org_code').on(table.organizationId, table.code),
    unique('uq_packaging_types_org_name').on(table.organizationId, table.name),
    codeCheck('packaging_types_code_chk', table.code),
    check('packaging_types_measures_chk', sql`${table.length} > 0 AND ${table.width} > 0 AND ${table.height} > 0`),
    index('idx_packaging_types_org').on(table.organizationId),
    orgIsolationPolicy(),
  ],
);

export type PackagingType = typeof packagingTypes.$inferSelect;
export type NewPackagingType = typeof packagingTypes.$inferInsert;

export const packagingTypeItems = commerceSchema.table(
  'packaging_type_items',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    packagingTypeId: uuid('packaging_type_id')
      .notNull()
      .references(() => packagingTypes.id, { onDelete: 'cascade' }),
    inventoryItemId: uuid('inventory_item_id')
      .notNull()
      .references(() => inventoryItems.id),
    quantity: decimal('quantity', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('uq_packaging_type_items_type_item').on(table.packagingTypeId, table.inventoryItemId),
    check('packaging_type_items_quantity_chk', sql`${table.quantity} > 0`),
    index('idx_packaging_type_items_type').on(table.packagingTypeId),
    orgIsolationPolicy(),
  ],
);

export type PackagingTypeItem = typeof packagingTypeItems.$inferSelect;
export type NewPackagingTypeItem = typeof packagingTypeItems.$inferInsert;
