import { FilterOperators } from '@vritti/api-sdk/conditions';
import type { TableFilters } from '@vritti/api-sdk/data-table';
import { and, eq, inArray, or, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type AnyPgColumn,
  bigint,
  boolean,
  check,
  decimal,
  index,
  QueryBuilder,
  text,
  timestamp,
  unique,
  uuid,
} from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, siteDocumentColumns, siteDocumentPolicies } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import {
  PriceControlValues,
  priceControlEnum,
  ReplenishmentMethodValues,
  replenishmentMethodEnum,
  SiteItemStatusValues,
  siteItemStatusEnum,
} from './enums';
import { siteStockOnHand } from './inventory-item-quants';
import { inventoryItems } from './inventory-items';
import { purchasingGroups } from './purchasing-groups';

export const inventoryItemSites = commerceSchema.table(
  'inventory_item_sites',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    ...siteDocumentColumns(),
    inventoryItemId: uuid('inventory_item_id')
      .notNull()
      .references(() => inventoryItems.id, { onDelete: 'cascade' }),
    status: siteItemStatusEnum('status').notNull().default(SiteItemStatusValues.ACTIVE),
    blockedReason: text('blocked_reason'),
    blockedAt: timestamp('blocked_at', { withTimezone: true }),
    replenishment: replenishmentMethodEnum('replenishment').notNull().default(ReplenishmentMethodValues.REORDER_POINT),
    safetyStock: decimal('safety_stock', { precision: 12, scale: 3, mode: 'number' }),
    reorderPoint: decimal('reorder_point', { precision: 12, scale: 3, mode: 'number' }),
    maxStock: decimal('max_stock', { precision: 12, scale: 3, mode: 'number' }),
    sourcingRulesRequired: boolean('sourcing_rules_required').notNull().default(false),
    // The buyer desk that buys the item for the site
    purchasingGroupId: uuid('purchasing_group_id')
      .notNull()
      .references(() => purchasingGroups.id, { onDelete: 'restrict' }),
    priceControl: priceControlEnum('price_control').notNull().default(PriceControlValues.MOVING_AVERAGE),
    valuationPrice: bigint('valuation_price', { mode: 'bigint' }),
    valuedPerBatch: boolean('valued_per_batch').notNull().default(false),
    stockValue: bigint('stock_value', { mode: 'bigint' }).notNull().default(0n),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_inventory_item_sites').on(table.inventoryItemId, table.siteId),
    // A site's items: the unique key leads with the item, so reading one site's would scan every site's
    index('idx_inventory_item_sites_site_item').on(table.siteId, table.inventoryItemId),
    check(
      'inventory_item_sites_replenishment_chk',
      sql`case ${table.replenishment}
        when ${ReplenishmentMethodValues.MANUAL} then ${table.safetyStock} is null and ${table.reorderPoint} is null and ${table.maxStock} is null
        else ${table.safetyStock} is not null and ${table.safetyStock} >= 0 and ${table.reorderPoint} > 0
          and ${table.safetyStock} <= ${table.reorderPoint} and ${table.maxStock} >= ${table.reorderPoint}
      end`,
    ),
    check(
      'inventory_item_sites_blocked_chk',
      sql`${table.status} <> ${SiteItemStatusValues.BLOCKED} or ${table.blockedReason} is not null`,
    ),
    check(
      'inventory_item_sites_valuation_price_chk',
      sql`${table.valuationPrice} is null or ${table.valuationPrice} > 0`,
    ),
    check('inventory_item_sites_stock_value_chk', sql`${table.stockValue} >= 0`),
    check(
      'inventory_item_sites_valued_per_batch_chk',
      sql`not ${table.valuedPerBatch} or ${table.priceControl} = ${PriceControlValues.MOVING_AVERAGE}`,
    ),
    ...siteDocumentPolicies({ purchasingOrgUpdates: true }),
  ],
);

export type InventoryItemSite = typeof inventoryItemSites.$inferSelect;
export type NewInventoryItemSite = typeof inventoryItemSites.$inferInsert;

// What the joined site's stock of the item is worth, in minor units of its legal entity's currency; 0 where the site
// does not carry the item
export const siteItemStockValue = sql<string>`coalesce(${inventoryItemSites.stockValue}, 0)`;

// What one site's stock of one item is worth, read per row of a query that does not join how the site carries it
export function itemStockValueAtSite(inventoryItemId: AnyPgColumn, siteId: AnyPgColumn) {
  const value = new QueryBuilder()
    .select({ value: inventoryItemSites.stockValue })
    .from(inventoryItemSites)
    .where(and(eq(inventoryItemSites.inventoryItemId, inventoryItemId), eq(inventoryItemSites.siteId, siteId)));
  return sql<string>`coalesce((${value}), 0)`;
}

// Where a site's on-hand quantity of an item sits: against its levels when it is replenished to a reorder point, only
// in or out of stock when it is bought by hand
export const StockStatusValues = {
  OUT_OF_STOCK: 'OUT_OF_STOCK',
  BELOW_SAFETY_STOCK: 'BELOW_SAFETY_STOCK',
  REORDER: 'REORDER',
  HEALTHY: 'HEALTHY',
  OVER_MAX: 'OVER_MAX',
  IN_STOCK: 'IN_STOCK',
} as const;
export type StockStatus = (typeof StockStatusValues)[keyof typeof StockStatusValues];

// The site stock table's status filter options: whether the site carries the item at all, whether its purchasing is
// blocked, whether it needs ordering, each stock status, and the band between the safety stock and the reorder point on
// its own
export const StockStatusFilterValues = {
  AT_SITE: 'AT_SITE',
  NOT_AT_SITE: 'NOT_AT_SITE',
  BLOCKED: 'BLOCKED',
  NO_STOCK_LEVELS: 'NO_STOCK_LEVELS',
  NEEDS_ORDERING: 'NEEDS_ORDERING',
  BETWEEN_SAFETY_STOCK_AND_REORDER: 'BETWEEN_SAFETY_STOCK_AND_REORDER',
  ...StockStatusValues,
} as const;
export type StockStatusFilter = (typeof StockStatusFilterValues)[keyof typeof StockStatusFilterValues];

// The stock status of an on-hand quantity against the site item read alongside it; null when the site does not carry
// the item
export function stockStatusSql(onHand: SQL): SQL<StockStatus | null> {
  const site = inventoryItemSites;
  return sql<StockStatus | null>`case
    when ${site.id} is null then null
    when ${onHand} <= 0 then ${StockStatusValues.OUT_OF_STOCK}
    when ${site.replenishment} = ${ReplenishmentMethodValues.MANUAL} then ${StockStatusValues.IN_STOCK}
    when ${onHand} <= ${site.safetyStock} then ${StockStatusValues.BELOW_SAFETY_STOCK}
    when ${onHand} <= ${site.reorderPoint} then ${StockStatusValues.REORDER}
    when ${onHand} > ${site.maxStock} then ${StockStatusValues.OVER_MAX}
    else ${StockStatusValues.HEALTHY}
  end`;
}

// Where the joined stock on hand sits against the site item read alongside it; null while none is joined
export const siteStockStatus = stockStatusSql(siteStockOnHand);

// What is on order for a site item, in primary units: open on purchase orders (our own sites' included) and still only
// requested on open purchases — and what the site has promised away on open B2B orders it supplies
export type SiteOnOrderSql = {
  onPo: SQL<number>;
  requested: SQL<number>;
  committed: SQL<number>;
};

// Where a site item's stock lands once everything on order arrives and what it promised away has left: on hand, plus
// open on purchase orders and still requested, less what it still has to ship on B2B orders
function willHaveSql(onHand: SQL, onOrder: SiteOnOrderSql): SQL {
  return sql`(${onHand} + ${onOrder.onPo} + ${onOrder.requested} - ${onOrder.committed})`;
}

// Whether the site item read alongside needs ordering, as SAP's reorder point planning reads it: replenished to a reorder
// point, with what the site will have (willHaveSql) at or below the reorder point and short of the maximum. The maximum
// is never below the reorder point, so it only needs checking where the two are equal — which keeps the on-order
// subqueries to one run per row instead of two
export function needsOrderingSql(onHand: SQL, onOrder: SiteOnOrderSql): SQL {
  const site = inventoryItemSites;
  const willHave = willHaveSql(onHand, onOrder);
  return sql`coalesce(${and(
    eq(site.replenishment, ReplenishmentMethodValues.REORDER_POINT),
    sql`${willHave} <= ${site.reorderPoint}`,
    or(sql`${site.reorderPoint} < ${site.maxStock}`, sql`${willHave} < ${site.maxStock}`),
  )}, false)`;
}

// How a stock query reads a site item's stock status and whether it needs ordering, for its status filter
export type SiteStockStatusSql = { status: SQL; needsOrdering: SQL };

const STOCK_STATUS_FILTER_MATCHES: Record<Exclude<StockStatusFilter, SiteItemFilter | StockFlowFilter>, string[]> = {
  [StockStatusFilterValues.AT_SITE]: Object.values(StockStatusValues),
  [StockStatusFilterValues.NOT_AT_SITE]: [StockStatusFilterValues.NOT_AT_SITE],
  [StockStatusFilterValues.OUT_OF_STOCK]: [StockStatusValues.OUT_OF_STOCK],
  [StockStatusFilterValues.BELOW_SAFETY_STOCK]: [StockStatusValues.OUT_OF_STOCK, StockStatusValues.BELOW_SAFETY_STOCK],
  [StockStatusFilterValues.BETWEEN_SAFETY_STOCK_AND_REORDER]: [StockStatusValues.REORDER],
  [StockStatusFilterValues.REORDER]: [
    StockStatusValues.OUT_OF_STOCK,
    StockStatusValues.BELOW_SAFETY_STOCK,
    StockStatusValues.REORDER,
  ],
  [StockStatusFilterValues.HEALTHY]: [StockStatusValues.HEALTHY],
  [StockStatusFilterValues.OVER_MAX]: [StockStatusValues.OVER_MAX],
  [StockStatusFilterValues.IN_STOCK]: [StockStatusValues.IN_STOCK],
};

const SITE_ITEM_FILTER_MATCHES = {
  [StockStatusFilterValues.BLOCKED]: () => eq(inventoryItemSites.status, SiteItemStatusValues.BLOCKED),
  [StockStatusFilterValues.NO_STOCK_LEVELS]: () =>
    eq(inventoryItemSites.replenishment, ReplenishmentMethodValues.MANUAL),
};
type SiteItemFilter = keyof typeof SITE_ITEM_FILTER_MATCHES;

// Filter options read from the stock and what is on order rather than from the stock status alone
type StockFlowFilter = typeof StockStatusFilterValues.NEEDS_ORDERING;

// The stock statuses the picked filter options stand for; an option that no longer exists stands for none
function matchedStatuses(options: string[]): string[] {
  return options.flatMap(
    (option) =>
      STOCK_STATUS_FILTER_MATCHES[option as Exclude<StockStatusFilter, SiteItemFilter | StockFlowFilter>] ?? [],
  );
}

// The site item conditions the picked filter options stand for
function matchedSiteItemConditions(options: string[]): SQL[] {
  return options.flatMap((option) =>
    option in SITE_ITEM_FILTER_MATCHES ? [SITE_ITEM_FILTER_MATCHES[option as SiteItemFilter]()] : [],
  );
}

// Whether the stock is one the picked status filter options stand for — the query's stock status, the joined site item
// itself for Blocked and No stock levels, and the query's needs-ordering check for Needs ordering; an item the site does
// not carry reads as NOT_AT_SITE, and options that no longer exist (a filter saved before the options changed) match every
// row
export function siteStockStatusMatchesSql(options: string[], stock: SiteStockStatusSql): SQL {
  const statuses = matchedStatuses(options);
  const matches = [
    ...(statuses.length > 0
      ? [inArray(sql`coalesce(${stock.status}, ${StockStatusFilterValues.NOT_AT_SITE})`, statuses)]
      : []),
    ...matchedSiteItemConditions(options),
    ...(options.includes(StockStatusFilterValues.NEEDS_ORDERING) ? [stock.needsOrdering] : []),
  ];
  if (matches.length === 0) return sql`true`;
  return or(...matches) as SQL;
}

// Whether the picked status filter options read what is on order (Needs Purchase) — the only time a stock query over a
// whole site joins the site's on-order totals rather than reading them for the rows it shows
export function stockStatusReadsOnOrder(options: string[]): boolean {
  return options.includes(StockStatusFilterValues.NEEDS_ORDERING);
}

// The stock status condition among a table's filters: the options it picks, none without one, and whether it excludes
// them
export function stockStatusCondition(filters: TableFilters): { options: string[]; excludes: boolean } {
  const condition = [...(filters.panel ?? []), ...(filters.context ?? [])].find(
    (candidate) => candidate.field === 'stockStatus',
  );
  return {
    options: condition ? [condition.value].flat().map(String) : [],
    excludes:
      condition?.operator === FilterOperators.IS_NOT_ANY_OF || condition?.operator === FilterOperators.NOT_EQUALS,
  };
}

// Whether a site that does not carry the item is one the picked status filter options stand for; options that no
// longer exist match every site, as they do in siteStockStatusMatchesSql
export function notAtSiteMatches(options: string[]): boolean {
  const statuses = matchedStatuses(options);
  const known = (option: string) =>
    option in SITE_ITEM_FILTER_MATCHES || option === StockStatusFilterValues.NEEDS_ORDERING;
  if (statuses.length === 0 && !options.some(known)) return true;
  return statuses.includes(StockStatusFilterValues.NOT_AT_SITE);
}
