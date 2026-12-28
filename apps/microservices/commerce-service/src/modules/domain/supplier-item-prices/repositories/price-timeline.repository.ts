import { Injectable } from '@nestjs/common';
import type { FieldMap, SortCondition, TimelineDays } from '@vritti/api-sdk/conditions';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, desc, eq, getColumns, inArray, isNotNull, isNull, or, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { QueryBuilder, unionAll } from '@vritti/api-sdk/drizzle-pg-core';
import {
  contentUomSymbolOf,
  inventoryItemMrps,
  inventoryItems,
  parties,
  supplierItemPrices,
  supplierItems,
  supplierPriceScalesOf,
  suppliers,
  uom,
} from '@/db/schema';
import type { PriceWithScalesRow } from './supplier-item-prices.repository';

// Whose price lines a timeline reads: one item's (every supplier's) or one supplier's (every item's)
export type PriceTimelineOf = { inventoryItemId: string } | { supplierId: string };

// Where a price timeline reads its prices: a site in a purchasing org, and the MRP its context names (null: a line per
// MRP the shown prices have, beside each supplier item's line for any MRP)
export type PriceTimelineAt = { purchasingOrgId: string; siteId: string; mrpId: string | null };

// A price line: a supplier item, for one MRP or for any, with the price in force on the as-of day
export type PriceTimelineLineRow = {
  supplierItemId: string;
  inventoryItemId: string;
  inventoryItemName: string;
  supplierId: string;
  supplierName: string;
  supplierCode: string;
  supplierItemCode: string | null;
  uomId: string;
  uomSymbol: string;
  mrpId: string | null;
  mrpAmount: bigint | null;
  mrpCurrencyCode: string | null;
};

export type PriceLines = ReturnType<PriceTimelineRepository['linesAt']>;

export type PriceOnAsOf = ReturnType<PriceTimelineRepository['priceOnAsOf']>;

// The sorts a price timeline offers: by supplier (the default), by item, or by the price on the as-of day
const PriceTimelineSortValues = {
  SUPPLIER_NAME: 'supplierName',
  INVENTORY_ITEM_NAME: 'inventoryItemName',
  PRICE_ON_AS_OF: 'priceOnAsOf',
} as const;

// The supplier items a timeline lists
function ofLines(of: PriceTimelineOf): SQL {
  return 'inventoryItemId' in of
    ? eq(supplierItems.inventoryItemId, of.inventoryItemId)
    : eq(supplierItems.supplierId, of.supplierId);
}

// The prices a site pays in the purchasing org: those for all its sites and its own, for the MRP and for any MRP when
// one is named
function paidAt(at: PriceTimelineAt): SQL {
  return and(
    eq(supplierItemPrices.purchasingOrganizationId, at.purchasingOrgId),
    or(isNull(supplierItemPrices.siteId), eq(supplierItemPrices.siteId, at.siteId)),
    at.mrpId ? or(isNull(supplierItemPrices.mrpId), eq(supplierItemPrices.mrpId, at.mrpId)) : undefined,
  ) as SQL;
}

// A price in force on a day
function inForceOn(day: string): SQL {
  return and(
    sql`${supplierItemPrices.validFrom} <= ${day}::date`,
    or(isNull(supplierItemPrices.validTo), sql`${supplierItemPrices.validTo} >= ${day}::date`),
  ) as SQL;
}

// The prices a timeline shows: those overlapping its window, and those in force on its as-of day
function shownBy(shown: TimelineDays): SQL {
  const overlaps = shown.window
    ? and(
        sql`${supplierItemPrices.validFrom} <= ${shown.window.to}::date`,
        or(isNull(supplierItemPrices.validTo), sql`${supplierItemPrices.validTo} >= ${shown.window.from}::date`),
      )
    : undefined;
  return or(overlaps, inForceOn(shown.asOf)) as SQL;
}

// Reads a price timeline at a site: its lines, paged, filtered and sorted in the query, and the prices they draw
@Injectable()
export class PriceTimelineRepository extends PrimaryBaseRepository<typeof supplierItems> {
  constructor(database: PrimaryDatabaseService) {
    super(database, supplierItems);
  }

  // The lines of the timeline: each supplier item's line for any MRP, and with no MRP in the context one per MRP its
  // shown prices are for
  linesAt(of: PriceTimelineOf, at: PriceTimelineAt, shown: TimelineDays) {
    const anyMrp = new QueryBuilder()
      .select({
        supplierItemId: sql<string>`${supplierItems.id}`.as('line_supplier_item_id'),
        mrpId: sql<string | null>`null::uuid`.as('line_mrp_id'),
      })
      .from(supplierItems)
      .where(ofLines(of));
    if (at.mrpId) return anyMrp.as('lines');
    const perMrp = new QueryBuilder()
      .selectDistinct({
        supplierItemId: sql<string>`${supplierItemPrices.supplierItemId}`.as('line_supplier_item_id'),
        mrpId: sql<string | null>`${supplierItemPrices.mrpId}`.as('line_mrp_id'),
      })
      .from(supplierItemPrices)
      .innerJoin(supplierItems, eq(supplierItems.id, supplierItemPrices.supplierItemId))
      .where(and(ofLines(of), paidAt(at), isNotNull(supplierItemPrices.mrpId), shownBy(shown)));
    return unionAll(anyMrp, perMrp).as('lines');
  }

  // The price each line pays on the as-of day: the most specific in force — the MRP's own before the one for any MRP,
  // the site's own before the one for all its sites — the later start between equals
  priceOnAsOf(lines: PriceLines, at: PriceTimelineAt, asOf: string) {
    return this.db
      .select({
        id: supplierItemPrices.id,
        unitPrice: supplierItemPrices.unitPrice,
        currencyCode: supplierItemPrices.currencyCode,
      })
      .from(supplierItemPrices)
      .where(
        and(
          eq(supplierItemPrices.supplierItemId, lines.supplierItemId),
          paidAt(at),
          at.mrpId ? undefined : sql`${supplierItemPrices.mrpId} is not distinct from ${lines.mrpId}`,
          inForceOn(asOf),
        ),
      )
      .orderBy(
        sql`${supplierItemPrices.mrpId} is null`,
        sql`${supplierItemPrices.siteId} is null`,
        desc(supplierItemPrices.validFrom),
      )
      .limit(1)
      .as('price_on_as_of');
  }

  // The table's filters and search: whether a line is priced on the as-of day, and the names and codes
  fieldMap(onAsOf: PriceOnAsOf): FieldMap {
    return {
      supplierName: { column: parties.displayName, type: 'string' },
      supplierCode: { column: suppliers.code, type: 'string' },
      supplierItemCode: { column: supplierItems.supplierItemCode, type: 'string' },
      inventoryItemName: { column: inventoryItems.name, type: 'string' },
      inForce: {
        expression: (value, operator) => {
          const priced = (String(value) === 'true') !== (operator === 'notEquals');
          return priced ? isNotNull(onAsOf.id) : isNull(onAsOf.id);
        },
        type: 'boolean',
      },
    };
  }

  // Orders the lines by supplier or by item (then unit, then the line for any MRP before those of each MRP by amount),
  // or by the price on the as-of day within its currency — lines without one last either way
  order(onAsOf: PriceOnAsOf, sort: SortCondition | undefined): SQL[] {
    const way = sql.raw(sort?.direction === 'desc' ? 'desc' : 'asc');
    const byName =
      sort?.field === PriceTimelineSortValues.INVENTORY_ITEM_NAME
        ? [inventoryItems.name, parties.displayName]
        : [parties.displayName, inventoryItems.name];
    const lineDesc = sort?.field !== PriceTimelineSortValues.PRICE_ON_AS_OF && sort?.direction === 'desc';
    const lineWay = sql.raw(lineDesc ? 'desc' : 'asc');
    const byLine = [
      ...byName.map((column) => sql`${column} ${lineWay}`),
      sql`${uom.symbol} ${lineWay}`,
      sql`${inventoryItemMrps.amount} ${sql.raw(lineDesc ? 'desc nulls last' : 'asc nulls first')}`,
      sql`${supplierItems.id} asc`,
    ];
    if (sort?.field !== PriceTimelineSortValues.PRICE_ON_AS_OF) return byLine;
    return [sql`${onAsOf.id} is null`, sql`${onAsOf.currencyCode} asc`, sql`${onAsOf.unitPrice} ${way}`, ...byLine];
  }

  // Returns one page of a price timeline's lines, each with its item, supplier, unit and MRP
  findForTable(options: {
    lines: PriceLines;
    onAsOf: PriceOnAsOf;
    where?: SQL;
    orderBy: SQL[];
    limit?: number;
    offset?: number;
  }): Promise<{ result: PriceTimelineLineRow[]; count: number }> {
    const { lines, onAsOf } = options;
    return this.findAllAndCount<PriceTimelineLineRow>({
      select: {
        supplierItemId: supplierItems.id,
        inventoryItemId: supplierItems.inventoryItemId,
        inventoryItemName: inventoryItems.name,
        supplierId: supplierItems.supplierId,
        supplierName: parties.displayName,
        supplierCode: suppliers.code,
        supplierItemCode: supplierItems.supplierItemCode,
        uomId: supplierItems.uomId,
        uomSymbol: uom.symbol,
        mrpId: lines.mrpId,
        mrpAmount: inventoryItemMrps.amount,
        mrpCurrencyCode: inventoryItemMrps.currencyCode,
      },
      joins: [
        { table: lines, on: eq(lines.supplierItemId, supplierItems.id), type: 'inner' },
        { table: inventoryItems, on: eq(inventoryItems.id, supplierItems.inventoryItemId), type: 'inner' },
        { table: suppliers, on: eq(suppliers.id, supplierItems.supplierId), type: 'inner' },
        { table: parties, on: eq(parties.id, suppliers.partyId), type: 'inner' },
        { table: uom, on: eq(uom.id, supplierItems.uomId), type: 'inner' },
        { table: inventoryItemMrps, on: eq(inventoryItemMrps.id, lines.mrpId) },
        { table: onAsOf, on: undefined, lateral: true },
      ],
      where: options.where,
      orderBy: options.orderBy,
      limit: options.limit,
      offset: options.offset,
      countMode: 'window',
    });
  }

  // Returns the prices the supplier items pay at the site that the timeline shows (its window and as-of day)
  findShownPrices(supplierItemIds: string[], at: PriceTimelineAt, shown: TimelineDays): Promise<PriceWithScalesRow[]> {
    if (supplierItemIds.length === 0) return Promise.resolve([]);
    return this.db
      .select({
        ...getColumns(supplierItemPrices),
        scales: supplierPriceScalesOf(supplierItemPrices.id),
        contentUomSymbol: contentUomSymbolOf(supplierItemPrices.contentUomId),
      })
      .from(supplierItemPrices)
      .where(and(inArray(supplierItemPrices.supplierItemId, supplierItemIds), paidAt(at), shownBy(shown)))
      .orderBy(supplierItemPrices.validFrom);
  }
}
