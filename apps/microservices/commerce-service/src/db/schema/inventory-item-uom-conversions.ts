import { and, eq, ne, type SQL, type SQLWrapper, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type AnyPgColumn,
  alias,
  check,
  decimal,
  index,
  integer,
  QueryBuilder,
  timestamp,
  unionAll,
  uniqueIndex,
  uuid,
} from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { inventoryItems } from './inventory-items';
import { uom } from './uom';

export const inventoryItemUomConversions = commerceSchema.table(
  'inventory_item_uom_conversions',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    inventoryItemId: uuid('inventory_item_id')
      .notNull()
      .references(() => inventoryItems.id, { onDelete: 'cascade' }),
    uomId: uuid('uom_id')
      .notNull()
      .references(() => uom.id, { onDelete: 'restrict' }),
    primaryUomQty: integer('primary_uom_qty').notNull(),
    uomQty: integer('uom_qty').notNull(),
    weight: decimal('weight', { precision: 12, scale: 3, mode: 'number' }),
    volume: decimal('volume', { precision: 12, scale: 3, mode: 'number' }),
    length: decimal('length', { precision: 12, scale: 3, mode: 'number' }),
    width: decimal('width', { precision: 12, scale: 3, mode: 'number' }),
    height: decimal('height', { precision: 12, scale: 3, mode: 'number' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex('uq_iiuc_item_uom').on(table.inventoryItemId, table.uomId),
    index('idx_iiuc_item').on(table.inventoryItemId),
    check('chk_iiuc_primary_uom_qty_positive', sql`${table.primaryUomQty} > 0`),
    check('chk_iiuc_uom_qty_positive', sql`${table.uomQty} > 0`),
    // One of the unit comes to the primary unit exactly at the 3 places quantities keep
    check('chk_iiuc_size_exact', sql`(${table.primaryUomQty}::bigint * 1000) % ${table.uomQty} = 0`),
    check(
      'inventory_item_uom_conversions_measures_chk',
      sql`(${table.weight} IS NULL OR ${table.weight} > 0)
        AND (${table.volume} IS NULL OR ${table.volume} > 0)
        AND (${table.length} IS NULL OR ${table.length} > 0)
        AND (${table.width} IS NULL OR ${table.width} > 0)
        AND (${table.height} IS NULL OR ${table.height} > 0)`,
    ),
    orgIsolationPolicy(),
  ],
);

// A conversion whose unit does not come to the item's primary unit exactly at the 3 places quantities keep, or to a
// whole number of it where the primary unit takes no decimals
export function inexactConversion(primaryAllowsDecimal: SQLWrapper | boolean): SQL {
  const { primaryUomQty, uomQty } = inventoryItemUomConversions;
  return sql`((${primaryUomQty}::bigint * 1000) % ${uomQty} <> 0 or (not ${primaryAllowsDecimal} and ${primaryUomQty} % ${uomQty} <> 0))`;
}

type ItemUnitsOf = { id: SQLWrapper | string; uomId: SQLWrapper | string };

type UnitColumns = { id: AnyPgColumn; baseUnitId: AnyPgColumn; baseUomQty: AnyPgColumn; uomQty: AnyPgColumn };

type ConversionColumns = { primaryUomQty: AnyPgColumn; uomQty: AnyPgColumn };

// A unit's group: the base unit it derives from, or itself when it is a base unit
function unitGroup(unit: UnitColumns): SQL {
  return sql`coalesce(${unit.baseUnitId}, ${unit.id})`;
}

// Builds one unit's size in stock units through the item's conversion on another unit of its group
function sizeThrough(unit: UnitColumns, viaUnit: UnitColumns, conversion: ConversionColumns) {
  return {
    stockUnits: sql`(${unit.baseUomQty}::numeric * ${viaUnit.uomQty} * ${conversion.primaryUomQty})`,
    units: sql`(${unit.uomQty}::numeric * ${viaUnit.baseUomQty} * ${conversion.uomQty})`,
  };
}

// Builds one unit's size in stock units within the stock unit's own group
function sizeWithinGroup(unit: UnitColumns, stockUnit: UnitColumns) {
  return {
    stockUnits: sql`(${unit.baseUomQty}::numeric * ${stockUnit.uomQty})`,
    units: sql`(${unit.uomQty}::numeric * ${stockUnit.baseUomQty})`,
  };
}

// Builds whether a size comes to the stock unit to 3 decimals, and whole where the stock unit takes no decimals
function comesExactly(size: { stockUnits: SQL; units: SQL }, stockAllowsDecimal: AnyPgColumn): SQL {
  return sql`(mod(${size.stockUnits} * 1000, ${size.units}) = 0
    and (${stockAllowsDecimal} or mod(${size.stockUnits}, ${size.units}) = 0))`;
}

// Builds the exact units an item can use, a unit possibly twice: its stock group's, its conversions', their groups'
export function itemUnits(item: ItemUnitsOf = { id: inventoryItems.id, uomId: inventoryItems.uomId }) {
  const stockUnit = alias(uom, 'stock_unit');
  const groupUnit = alias(uom, 'group_unit');
  const viaUnit = alias(uom, 'via_unit');
  const viaConversion = alias(inventoryItemUomConversions, 'via_conversion');
  return unionAll(
    new QueryBuilder()
      .select({ uomId: groupUnit.id })
      .from(groupUnit)
      .innerJoin(stockUnit, eq(unitGroup(groupUnit), unitGroup(stockUnit)))
      .where(
        and(eq(stockUnit.id, item.uomId), comesExactly(sizeWithinGroup(groupUnit, stockUnit), stockUnit.allowDecimal)),
      ),
    new QueryBuilder()
      .select({ uomId: viaConversion.uomId })
      .from(viaConversion)
      .where(eq(viaConversion.inventoryItemId, item.id)),
    new QueryBuilder()
      .select({ uomId: groupUnit.id })
      .from(viaConversion)
      .innerJoin(viaUnit, eq(viaUnit.id, viaConversion.uomId))
      .innerJoin(groupUnit, and(eq(unitGroup(groupUnit), unitGroup(viaUnit)), ne(groupUnit.id, viaUnit.id)))
      .innerJoin(stockUnit, eq(stockUnit.id, item.uomId))
      .where(
        and(
          eq(viaConversion.inventoryItemId, item.id),
          comesExactly(sizeThrough(groupUnit, viaUnit, viaConversion), stockUnit.allowDecimal),
        ),
      ),
  );
}

// Builds how many stock units one of the unit comes to for the item, or null when the item can't convert it
export function stockUnitsPerUnit(item: ItemUnitsOf, unit: UnitColumns): SQL<string | null> {
  const stockUnit = alias(uom, 'size_stock_unit');
  const ownConversion = alias(inventoryItemUomConversions, 'size_own_conversion');
  const viaUnit = alias(uom, 'size_via_unit');
  const viaConversion = alias(inventoryItemUomConversions, 'size_via_conversion');
  const through = sizeThrough(unit, viaUnit, viaConversion);
  const ownSize = new QueryBuilder()
    .select({ size: sql`${ownConversion.primaryUomQty}::numeric / ${ownConversion.uomQty}` })
    .from(ownConversion)
    .where(and(eq(ownConversion.inventoryItemId, item.id), eq(ownConversion.uomId, unit.id)));
  const stockUnitInGroup = (column: AnyPgColumn) =>
    new QueryBuilder()
      .select({ qty: column })
      .from(stockUnit)
      .where(and(eq(stockUnit.id, item.uomId), eq(unitGroup(stockUnit), unitGroup(unit))));
  const groupSize = sql`(${unit.baseUomQty}::numeric * (${stockUnitInGroup(stockUnit.uomQty)}))
    / (${unit.uomQty} * (${stockUnitInGroup(stockUnit.baseUomQty)}))`;
  const throughSize = new QueryBuilder()
    .select({ size: sql`${through.stockUnits} / ${through.units}` })
    .from(viaConversion)
    .innerJoin(viaUnit, eq(viaUnit.id, viaConversion.uomId))
    .where(and(eq(viaConversion.inventoryItemId, item.id), eq(unitGroup(viaUnit), unitGroup(unit))))
    .orderBy(sql`${viaUnit.baseUnitId} nulls first`)
    .limit(1);
  return sql<string | null>`case when ${unit.id} = ${item.uomId} then 1::numeric
    else coalesce((${ownSize}), ${groupSize}, (${throughSize})) end`;
}

export type InventoryItemUomConversion = typeof inventoryItemUomConversions.$inferSelect;
export type NewInventoryItemUomConversion = typeof inventoryItemUomConversions.$inferInsert;

export type DisplayUnitRatios = {
  conversion: { primaryUomQty: number; uomQty: number } | null;
  throughConversion: { primaryUomQty: number; uomQty: number; viaBaseUomQty: number; viaUomQty: number } | null;
  displayUom: { symbol: string; baseUomQty: number; uomQty: number };
  primaryUom: { symbol: string; baseUomQty: number; uomQty: number };
  cascadeUnits: boolean;
  packs: { symbol: string; primaryUomQty: number; uomQty: number }[];
};

// The item's pack conversions with their units' symbols, as a JSON array (empty without any)
function packConversions() {
  const pack = alias(inventoryItemUomConversions, 'pack_conversion');
  const packUom = alias(uom, 'pack_uom');
  return sql`(${new QueryBuilder()
    .select({
      packs: sql`COALESCE(json_agg(json_build_object(
        'symbol', ${packUom.symbol}, 'primaryUomQty', ${pack.primaryUomQty}, 'uomQty', ${pack.uomQty})), '[]'::json)`,
    })
    .from(pack)
    .innerJoin(packUom, eq(packUom.id, pack.uomId))
    .where(eq(pack.inventoryItemId, inventoryItems.id))})`;
}

// Builds the stored figures that turn the item read alongside into its display unit; the arithmetic is the service's
export function displayUnitRatios() {
  const displayUom = alias(uom, 'display_uom');
  const primaryUom = alias(uom, 'primary_uom');
  const viaUnit = alias(uom, 'display_via_unit');
  const viaConversion = alias(inventoryItemUomConversions, 'display_via_conversion');
  const throughConversion = new QueryBuilder()
    .select({
      conversion: sql`json_build_object(
        'primaryUomQty', ${viaConversion.primaryUomQty}, 'uomQty', ${viaConversion.uomQty},
        'viaBaseUomQty', ${viaUnit.baseUomQty}, 'viaUomQty', ${viaUnit.uomQty})`,
    })
    .from(viaConversion)
    .innerJoin(viaUnit, eq(viaUnit.id, viaConversion.uomId))
    .where(
      and(
        eq(viaConversion.inventoryItemId, inventoryItems.id),
        eq(unitGroup(viaUnit), unitGroup(displayUom)),
        sql`${unitGroup(displayUom)} <> ${unitGroup(primaryUom)}`,
      ),
    )
    .orderBy(sql`${viaUnit.baseUnitId} nulls first`)
    .limit(1);
  return sql<DisplayUnitRatios>`(${new QueryBuilder()
    .select({
      ratios: sql`json_build_object(
        'conversion', CASE WHEN ${inventoryItemUomConversions.id} IS NULL THEN NULL ELSE json_build_object(
          'primaryUomQty', ${inventoryItemUomConversions.primaryUomQty},
          'uomQty', ${inventoryItemUomConversions.uomQty}) END,
        'throughConversion', (${throughConversion}),
        'cascadeUnits', ${inventoryItems.cascadeUnits},
        'packs', CASE WHEN ${inventoryItems.cascadeUnits} THEN ${packConversions()} ELSE '[]'::json END,
        'displayUom', json_build_object(
          'symbol', ${displayUom.symbol}, 'baseUomQty', ${displayUom.baseUomQty}, 'uomQty', ${displayUom.uomQty}),
        'primaryUom', json_build_object(
          'symbol', ${primaryUom.symbol}, 'baseUomQty', ${primaryUom.baseUomQty}, 'uomQty', ${primaryUom.uomQty}))`,
    })
    .from(displayUom)
    .innerJoin(primaryUom, eq(primaryUom.id, inventoryItems.uomId))
    .leftJoin(
      inventoryItemUomConversions,
      and(
        eq(inventoryItemUomConversions.inventoryItemId, inventoryItems.id),
        eq(inventoryItemUomConversions.uomId, inventoryItems.displayUomId),
      ),
    )
    .where(eq(displayUom.id, inventoryItems.displayUomId))})`;
}
