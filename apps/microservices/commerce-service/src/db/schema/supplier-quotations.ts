import { and, eq, exists, isNull, not, notExists, or, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type AnyPgColumn,
  alias,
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
  scopeFromOwnerPolicies,
} from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { inventoryItemMrps } from './inventory-item-mrps';
import { itemUnits } from './inventory-item-uom-conversions';
import { inventoryItems } from './inventory-items';
import { purchaseItems } from './purchase-items';
import { purchases } from './purchases';
import { purchasingOrgSupplierSettings } from './purchasing-org-supplier-settings';
import type { SupplierPriceScale } from './supplier-item-prices';
import { suppliers } from './suppliers';
import { uom } from './uom';

// A supplier's price list document: the purchasing organization records it once and posts it to itself or to the sites
// it applies to
export const supplierQuotations = commerceSchema.table(
  'supplier_quotations',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    purchasingOrganizationId: purchasingOrganizationIdColumn().notNull(),
    supplierId: uuid('supplier_id')
      .notNull()
      .references(() => suppliers.id, { onDelete: 'restrict' }),
    purchaseId: uuid('purchase_id').references(() => purchases.id, { onDelete: 'set null' }),
    quotationNumber: varchar('quotation_number', { length: 100 }).notNull(),
    // One of the supplier's currencies; every line's price and MRP is in it
    currencyCode: varchar('currency_code', { length: 3 }).notNull(),
    quotationDate: date('quotation_date', { mode: 'string' }).notNull(),
    validFrom: date('valid_from', { mode: 'string' }).notNull(),
    validTo: date('valid_to', { mode: 'string' }),
    note: varchar('note', { length: 500 }),
    postedAt: timestamp('posted_at', { withTimezone: true }),
    postedBy: uuid('posted_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex('uq_supplier_quotations_supplier_number').on(
      table.purchasingOrganizationId,
      table.supplierId,
      table.quotationNumber,
    ),
    uniqueIndex('uq_supplier_quotations_purchase_supplier_draft')
      .on(table.purchaseId, table.supplierId)
      .where(sql`${table.postedAt} IS NULL`),
    index('idx_supplier_quotations_supplier').on(table.supplierId, table.validFrom),
    index('idx_supplier_quotations_purchasing_org').on(table.purchasingOrganizationId),
    index('idx_supplier_quotations_purchase').on(table.purchaseId),
    check('supplier_quotations_validity_chk', sql`${table.validTo} IS NULL OR ${table.validTo} >= ${table.validFrom}`),
    ...purchasingOrgOwnedPolicies(),
  ],
);

export type SupplierQuotation = typeof supplierQuotations.$inferSelect;
export type NewSupplierQuotation = typeof supplierQuotations.$inferInsert;

// One quoted item in a unit: the price terms every posting of the quotation receives. Posting finds or creates the
// matching supplier item (supplier + item + unit) and sets it up at the site
export const supplierQuotationItems = commerceSchema.table(
  'supplier_quotation_items',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    quotationId: uuid('quotation_id')
      .notNull()
      .references(() => supplierQuotations.id, { onDelete: 'cascade' }),
    inventoryItemId: uuid('inventory_item_id')
      .notNull()
      .references(() => inventoryItems.id, { onDelete: 'restrict' }),
    uomId: uuid('uom_id')
      .notNull()
      .references(() => uom.id, { onDelete: 'restrict' }),
    purchaseItemId: uuid('purchase_item_id').references(() => purchaseItems.id, { onDelete: 'set null' }),
    supplierItemCode: varchar('supplier_item_code', { length: 100 }),
    unitPrice: bigint('unit_price', { mode: 'bigint' }).notNull(),
    contentUomId: uuid('content_uom_id').references(() => uom.id, { onDelete: 'restrict' }),
    contentUnitPrice: bigint('content_unit_price', { mode: 'bigint' }),
    mrp: bigint('mrp', { mode: 'bigint' }),
    schemeBuyQty: decimal('scheme_buy_qty', { precision: 12, scale: 3, mode: 'number' }),
    schemeFreeQty: decimal('scheme_free_qty', { precision: 12, scale: 3, mode: 'number' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex('uq_supplier_quotation_items_item_uom_mrp').on(
      table.quotationId,
      table.inventoryItemId,
      table.uomId,
      sql`coalesce(${table.mrp}, -1)`,
    ),
    uniqueIndex('uq_supplier_quotation_items_purchase_item').on(table.quotationId, table.purchaseItemId),
    index('idx_supplier_quotation_items_inventory_item').on(table.inventoryItemId),
    index('idx_supplier_quotation_items_purchase_item').on(table.purchaseItemId),
    check(
      'supplier_quotation_items_content_price_chk',
      sql`(${table.contentUomId} IS NULL) = (${table.contentUnitPrice} IS NULL) AND (${table.contentUnitPrice} IS NULL OR ${table.contentUnitPrice} > 0)`,
    ),
    check(
      'supplier_quotation_items_scheme_chk',
      sql`(${table.schemeBuyQty} IS NULL) = (${table.schemeFreeQty} IS NULL)`,
    ),
    ...scopeFromOwnerPolicies({ owner: supplierQuotations, fk: table.quotationId, ownerIs: 'purchasingOrg' }),
  ],
);

export const supplierQuotationItemScales = commerceSchema.table(
  'supplier_quotation_item_scales',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    quotationId: uuid('quotation_id')
      .notNull()
      .references(() => supplierQuotations.id, { onDelete: 'cascade' }),
    quotationItemId: uuid('quotation_item_id')
      .notNull()
      .references(() => supplierQuotationItems.id, { onDelete: 'cascade' }),
    fromQty: decimal('from_qty', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    unitPrice: bigint('unit_price', { mode: 'bigint' }).notNull(),
    contentUnitPrice: bigint('content_unit_price', { mode: 'bigint' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('uq_supplier_quotation_item_scales_from').on(table.quotationItemId, table.fromQty),
    index('idx_supplier_quotation_item_scales_quotation').on(table.quotationId),
    check('supplier_quotation_item_scales_from_qty_chk', sql`${table.fromQty} > 0`),
    check('supplier_quotation_item_scales_unit_price_chk', sql`${table.unitPrice} > 0`),
    ...scopeFromOwnerPolicies({ owner: supplierQuotations, fk: table.quotationId, ownerIs: 'purchasingOrg' }),
  ],
);

export type SupplierQuotationItemScale = typeof supplierQuotationItemScales.$inferSelect;
export type NewSupplierQuotationItemScale = typeof supplierQuotationItemScales.$inferInsert;

// A quotation line's quantity breaks, lowest quantity first, read beside the line in the same query
export function quotationItemScalesOf(quotationItemId: AnyPgColumn): SQL<SupplierPriceScale[]> {
  // Nested so the columns keep their table names: drizzle writes the columns a select field names directly without
  // them when the query reads one table, which would turn the outer id into the breaks' own
  const breaks = sql`select coalesce(jsonb_agg(jsonb_build_object('fromQty', ${supplierQuotationItemScales.fromQty}, 'unitPrice', ${supplierQuotationItemScales.unitPrice}::text, 'contentUnitPrice', ${supplierQuotationItemScales.contentUnitPrice}::text) order by ${supplierQuotationItemScales.fromQty}), '[]'::jsonb) from ${supplierQuotationItemScales} where ${supplierQuotationItemScales.quotationItemId} = ${quotationItemId}`;
  return sql<SupplierPriceScale[]>`(${breaks})`;
}

export type SupplierQuotationItem = typeof supplierQuotationItems.$inferSelect;
export type NewSupplierQuotationItem = typeof supplierQuotationItems.$inferInsert;

const quotedLines = alias(supplierQuotationItems, 'quoted_lines');
const quotedMrpLines = alias(supplierQuotationItems, 'quoted_mrp_lines');
const unquotedMrps = alias(inventoryItemMrps, 'unquoted_mrps');
const quotationCurrency = alias(supplierQuotations, 'quotation_currency');
const quotationRules = alias(supplierQuotations, 'quotation_rules');
const quotationOwner = alias(supplierQuotations, 'quotation_owner');

// Whether the quotation has a line quoting the MRP read alongside, for its item in its unit
export function itemMrpOnQuotation(quotationId: string): SQL {
  return exists(
    new QueryBuilder()
      .select({ one: sql`1` })
      .from(quotedLines)
      .where(
        and(
          eq(quotedLines.quotationId, quotationId),
          eq(quotedLines.inventoryItemId, inventoryItemMrps.inventoryItemId),
          eq(quotedLines.uomId, inventoryItemMrps.uomId),
          eq(quotedLines.mrp, inventoryItemMrps.amount),
        ),
      ),
  );
}

// Whether the quotation quotes the item in the unit with no MRP and with every MRP the item has in that unit and the
// quotation's currency, so no further line for them can be added
function quotedInEveryMrp(quotationId: string, inventoryItemId: AnyPgColumn | string, uomId: AnyPgColumn): SQL {
  const currency = new QueryBuilder()
    .select({ currencyCode: quotationCurrency.currencyCode })
    .from(quotationCurrency)
    .where(eq(quotationCurrency.id, quotationId));
  const noMrpLine = new QueryBuilder()
    .select({ one: sql`1` })
    .from(quotedLines)
    .where(
      and(
        eq(quotedLines.quotationId, quotationId),
        eq(quotedLines.inventoryItemId, inventoryItemId),
        eq(quotedLines.uomId, uomId),
        isNull(quotedLines.mrp),
      ),
    );
  const unquotedMrp = new QueryBuilder()
    .select({ one: sql`1` })
    .from(unquotedMrps)
    .where(
      and(
        eq(unquotedMrps.inventoryItemId, inventoryItemId),
        eq(unquotedMrps.uomId, uomId),
        sql`${unquotedMrps.currencyCode} = (${currency})`,
        notExists(
          new QueryBuilder()
            .select({ one: sql`1` })
            .from(quotedMrpLines)
            .where(
              and(
                eq(quotedMrpLines.quotationId, quotationId),
                eq(quotedMrpLines.inventoryItemId, inventoryItemId),
                eq(quotedMrpLines.uomId, uomId),
                eq(quotedMrpLines.mrp, unquotedMrps.amount),
              ),
            ),
        ),
      ),
    );
  return and(exists(noMrpLine), notExists(unquotedMrp)) as SQL;
}

// Builds whether the quotation quotes the item read alongside in every unit it can be bought in, at every MRP
function quotedInEveryUnit(quotationId: string): SQL {
  const units = itemUnits().as('quotable_units');
  const unquotedUnit = new QueryBuilder()
    .select({ one: sql`1` })
    .from(units)
    .where(not(quotedInEveryMrp(quotationId, inventoryItems.id, units.uomId)));
  return notExists(unquotedUnit);
}

// Builds whether the quotation's purchasing org may quote new MRPs, as it may with no settings row
function quotationMayAddMrps(quotationId: string): SQL {
  return notExists(
    new QueryBuilder()
      .select({ one: sql`1` })
      .from(purchasingOrgSupplierSettings)
      .innerJoin(
        quotationRules,
        eq(quotationRules.purchasingOrganizationId, purchasingOrgSupplierSettings.purchasingOrganizationId),
      )
      .where(and(eq(quotationRules.id, quotationId), not(purchasingOrgSupplierSettings.quotationsAddMrps))),
  );
}

// The quotation's supplier, as a value to compare against
export function quotationSupplierId(quotationId: string): SQL {
  return sql`(${new QueryBuilder()
    .select({ supplierId: quotationOwner.supplierId })
    .from(quotationOwner)
    .where(eq(quotationOwner.id, quotationId))})`;
}

// The quotation's currency, as a value to compare against
export function quotationCurrencyCode(quotationId: string): SQL {
  return sql`(${new QueryBuilder()
    .select({ currencyCode: quotationOwner.currencyCode })
    .from(quotationOwner)
    .where(eq(quotationOwner.id, quotationId))})`;
}

// Whether the quotation can take another line for the item read alongside: always while its purchasing org may quote
// new MRPs, else until it quotes the item in every unit it can be bought in with no MRP and every MRP it has there
export function itemQuotable(quotationId: string): SQL {
  return or(quotationMayAddMrps(quotationId), not(quotedInEveryUnit(quotationId))) as SQL;
}

// Whether the quotation can take another line for the item in the unit, under the same rule as itemQuotable
export function unitQuotable(quotationId: string, inventoryItemId: AnyPgColumn | string, uomId: AnyPgColumn): SQL {
  return or(quotationMayAddMrps(quotationId), not(quotedInEveryMrp(quotationId, inventoryItemId, uomId))) as SQL;
}
