import { and, eq, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type AnyPgColumn,
  bigint,
  check,
  date,
  decimal,
  index,
  QueryBuilder,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import {
  organizationIdColumn,
  purchasingOrganizationIdColumn,
  purchasingOrgOwnedPolicies,
  siteStratum,
} from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { supplierPriceSourceEnum } from './enums';
import { inventoryItemMrps, mrpStratum } from './inventory-item-mrps';
import { supplierQuotations } from './supplier-quotations';
import { supplierItems } from './suppliers';
import { uom } from './uom';

// One quantity break of a price as code reads it beside its price: ordering at least this much of the unit brings the
// unit price to this, in minor units of the price's currency written as text; lowest quantity first
export interface SupplierPriceScale {
  fromQty: number;
  unitPrice: string;
  // What the content costs from this quantity up, for a price agreed for the content; else null
  contentUnitPrice: string | null;
}

export const supplierItemPrices = commerceSchema.table(
  'supplier_item_prices',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    purchasingOrganizationId: purchasingOrganizationIdColumn().notNull(),
    siteId: uuid('site_id'),
    supplierItemId: uuid('supplier_item_id')
      .notNull()
      // A priced supplier item cannot be deleted: its price history is never dropped with it
      .references(() => supplierItems.id, { onDelete: 'restrict' }),
    unitPrice: bigint('unit_price', { mode: 'bigint' }).notNull(),
    contentUomId: uuid('content_uom_id').references(() => uom.id, { onDelete: 'restrict' }),
    contentUnitPrice: bigint('content_unit_price', { mode: 'bigint' }),
    // One of the supplier's currencies; each price carries its own, so a supplier can requote an item in another
    currencyCode: varchar('currency_code', { length: 3 }).notNull(),
    mrpId: uuid('mrp_id').references(() => inventoryItemMrps.id, { onDelete: 'restrict' }),
    schemeBuyQty: decimal('scheme_buy_qty', { precision: 12, scale: 3, mode: 'number' }),
    schemeFreeQty: decimal('scheme_free_qty', { precision: 12, scale: 3, mode: 'number' }),
    validFrom: date('valid_from', { mode: 'string' }).notNull(),
    validTo: date('valid_to', { mode: 'string' }),
    source: supplierPriceSourceEnum('source').notNull().default('MANUAL'),
    quotationId: uuid('quotation_id').references(() => supplierQuotations.id, { onDelete: 'restrict' }),
    note: varchar('note', { length: 500 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex('uq_supplier_item_prices_from').on(
      table.supplierItemId,
      table.purchasingOrganizationId,
      siteStratum(table.siteId),
      mrpStratum(table.mrpId),
      table.validFrom,
    ),
    uniqueIndex('uq_supplier_item_prices_open')
      .on(table.supplierItemId, table.purchasingOrganizationId, siteStratum(table.siteId), mrpStratum(table.mrpId))
      .where(sql`${table.validTo} IS NULL`),
    check(
      'supplier_item_prices_content_price_chk',
      sql`(${table.contentUomId} IS NULL) = (${table.contentUnitPrice} IS NULL) AND (${table.contentUnitPrice} IS NULL OR ${table.contentUnitPrice} > 0)`,
    ),
    index('idx_supplier_item_prices_item').on(table.supplierItemId, table.validFrom),
    index('idx_supplier_item_prices_purchasing_org').on(table.purchasingOrganizationId),
    index('idx_supplier_item_prices_site').on(table.siteId),
    index('idx_supplier_item_prices_mrp').on(table.mrpId),
    index('idx_supplier_item_prices_quotation').on(table.quotationId),
    ...purchasingOrgOwnedPolicies({ siteRows: true }),
  ],
);

export const supplierItemPriceScales = commerceSchema.table(
  'supplier_item_price_scales',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    purchasingOrganizationId: purchasingOrganizationIdColumn().notNull(),
    siteId: uuid('site_id'),
    priceId: uuid('price_id')
      .notNull()
      .references(() => supplierItemPrices.id, { onDelete: 'cascade' }),
    fromQty: decimal('from_qty', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    unitPrice: bigint('unit_price', { mode: 'bigint' }).notNull(),
    contentUnitPrice: bigint('content_unit_price', { mode: 'bigint' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('uq_supplier_item_price_scales_from').on(table.priceId, table.fromQty),
    index('idx_supplier_item_price_scales_purchasing_org').on(table.purchasingOrganizationId),
    index('idx_supplier_item_price_scales_site').on(table.siteId),
    check('supplier_item_price_scales_from_qty_chk', sql`${table.fromQty} > 0`),
    check('supplier_item_price_scales_unit_price_chk', sql`${table.unitPrice} > 0`),
    ...purchasingOrgOwnedPolicies({ siteRows: true }),
  ],
);

export type SupplierItemPriceScale = typeof supplierItemPriceScales.$inferSelect;
export type NewSupplierItemPriceScale = typeof supplierItemPriceScales.$inferInsert;

// A price's quantity breaks, lowest quantity first, read beside the price in the same query
export function supplierPriceScalesOf(priceId: AnyPgColumn): SQL<SupplierPriceScale[]> {
  // Nested so the columns keep their table names: drizzle writes the columns a select field names directly without
  // them when the query reads one table, which would turn the outer id into the breaks' own
  const breaks = sql`select coalesce(jsonb_agg(jsonb_build_object('fromQty', ${supplierItemPriceScales.fromQty}, 'unitPrice', ${supplierItemPriceScales.unitPrice}::text, 'contentUnitPrice', ${supplierItemPriceScales.contentUnitPrice}::text) order by ${supplierItemPriceScales.fromQty}), '[]'::jsonb) from ${supplierItemPriceScales} where ${supplierItemPriceScales.priceId} = ${priceId}`;
  return sql<SupplierPriceScale[]>`(${breaks})`;
}

export type SupplierItemPrice = typeof supplierItemPrices.$inferSelect;
export type NewSupplierItemPrice = typeof supplierItemPrices.$inferInsert;

type PriceMrpColumns = { supplierItemId: AnyPgColumn; currencyCode: AnyPgColumn; mrpId: AnyPgColumn };

// The MRP current for a price's supplier item, in its unit and the price's currency; NULL when the item has none
export function currentMrpIdOfPrice(prices: PriceMrpColumns): SQL {
  return sql`(${new QueryBuilder()
    .select({ id: inventoryItemMrps.id })
    .from(inventoryItemMrps)
    .innerJoin(supplierItems, eq(supplierItems.id, prices.supplierItemId))
    .where(
      and(
        eq(inventoryItemMrps.inventoryItemId, supplierItems.inventoryItemId),
        eq(inventoryItemMrps.uomId, supplierItems.uomId),
        eq(inventoryItemMrps.currencyCode, prices.currencyCode),
        eq(inventoryItemMrps.isCurrent, true),
      ),
    )})`;
}

// How well a price fits the MRP a buyer asks for: 0 that MRP's own price, 1 the price for any MRP, 2 another MRP's. Asking
// for none takes the item's current MRP
export function mrpRank(prices: PriceMrpColumns, mrpId?: string | null): SQL<number> {
  const wanted = mrpId ? sql`${mrpId}::uuid` : currentMrpIdOfPrice(prices);
  return sql<number>`case when ${prices.mrpId} = ${wanted} then 0 when ${prices.mrpId} is null then 1 else 2 end`;
}
