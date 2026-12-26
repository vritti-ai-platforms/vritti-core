import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  bigint,
  boolean,
  check,
  codeCheck,
  decimal,
  index,
  integer,
  jsonb,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { fulfilmentTypeEnum, type PropertyType } from './enums';
import { inventoryItemMrps } from './inventory-item-mrps';
import { inventoryItems } from './inventory-items';
import { offerings } from './offerings';
import { taxClasses } from './tax-classes';
import { uom } from './uom';

// One value of a property as a variant shows it: `key` is what a filter names it by, `sortOrder` is a list entry's
// place in its list, and the typed fields are present for the property's type only
export interface VariantPropertyValue {
  key: string;
  label: string;
  sortOrder?: number;
  number?: string;
  baseNumber?: string;
  unit?: { symbol: string; name: string };
  boolean?: boolean;
  date?: string;
}

// One property a variant shows, cached on the variant for the storefront
export interface VariantProperty {
  code: string;
  name: string;
  type: PropertyType;
  isVariant: boolean;
  sortOrder: number;
  values: VariantPropertyValue[];
}

export const offeringVariants = commerceSchema.table(
  'offering_variants',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    offeringId: uuid('offering_id')
      .notNull()
      .references(() => offerings.id, { onDelete: 'cascade' }),
    code: varchar('code', { length: 200 }).notNull(),
    externalSku: varchar('external_sku', { length: 100 }),
    properties: jsonb('properties').$type<VariantProperty[]>().notNull().default([]),
    salesUomId: uuid('sales_uom_id')
      .notNull()
      .references(() => uom.id),
    taxClassId: uuid('tax_class_id')
      .notNull()
      .references(() => taxClasses.id),
    isTaxClassOverridden: boolean('is_tax_class_overridden').notNull().default(false),
    // The MRP of one sales unit, and the MRP of the item it was worked out from. A variant made of several items has
    // its amount entered by hand and names no item MRP
    inventoryItemMrpId: uuid('inventory_item_mrp_id').references(() => inventoryItemMrps.id, { onDelete: 'set null' }),
    mrpAmount: bigint('mrp_amount', { mode: 'bigint' }),
    mrpCurrencyCode: varchar('mrp_currency_code', { length: 3 }),
    fulfilmentType: fulfilmentTypeEnum('fulfilment_type').notNull(),
    isFulfilmentOverridden: boolean('is_fulfilment_overridden').notNull().default(false),
    isActive: boolean('is_active').notNull().default(false),
    isOfferingActive: boolean('is_offering_active').notNull().default(false),
    combinationKey: text('combination_key').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_offering_variants_org_code').on(table.organizationId, table.code),
    codeCheck('offering_variants_code_chk', table.code),
    unique('uq_offering_variants_offering_combination').on(table.offeringId, table.combinationKey),
    unique('uq_offering_variants_org_external_sku').on(table.organizationId, table.externalSku),
    index('idx_offering_variants_offering').on(table.offeringId, table.code),
    index('idx_offering_variants_mrp').on(table.inventoryItemMrpId),
    check(
      'offering_variants_mrp_chk',
      sql`(${table.mrpAmount} is null) = (${table.mrpCurrencyCode} is null)
        and (${table.inventoryItemMrpId} is null or ${table.mrpAmount} is not null)
        and (${table.mrpAmount} is null or ${table.mrpAmount} > 0)`,
    ),
    index('idx_offering_variants_properties').using('gin', table.properties.op('jsonb_path_ops')),
    orgIsolationPolicy(),
  ],
);

export type OfferingVariant = typeof offeringVariants.$inferSelect;
export type NewOfferingVariant = typeof offeringVariants.$inferInsert;

export const offeringBom = commerceSchema.table(
  'offering_bom',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    variantId: uuid('variant_id')
      .notNull()
      .references(() => offeringVariants.id, { onDelete: 'cascade' }),
    inventoryItemId: uuid('inventory_item_id')
      .notNull()
      .references(() => inventoryItems.id, { onDelete: 'restrict' }),
    quantity: decimal('quantity', { precision: 12, scale: 3, mode: 'number' }).notNull().default(1),
    uomId: uuid('uom_id')
      .notNull()
      .references(() => uom.id),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_offering_bom_variant_item_uom').on(table.variantId, table.inventoryItemId, table.uomId),
    index('idx_offering_bom_variant').on(table.variantId, table.sortOrder),
    index('idx_offering_bom_item').on(table.inventoryItemId),
    orgIsolationPolicy(),
  ],
);

export type OfferingBomLine = typeof offeringBom.$inferSelect;
export type NewOfferingBomLine = typeof offeringBom.$inferInsert;

const VARIANT_LABEL_SEPARATOR = ' · ';

// Flattens an offering's name and the values a variant is made from into the one string an order line snapshots
export function variantLabel(offeringName: string, properties: VariantProperty[] = [], max = 500): string {
  const values = properties
    .filter((property) => property.isVariant)
    .flatMap((property) => property.values.map((entry) => entry.label));
  return [offeringName, ...values].join(VARIANT_LABEL_SEPARATOR).slice(0, max);
}
