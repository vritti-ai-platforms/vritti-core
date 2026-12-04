import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import {
  and,
  eq,
  exists,
  getColumns,
  gt,
  inArray,
  isNotNull,
  notExists,
  notInArray,
  or,
  type SQL,
  sql,
} from '@vritti/api-sdk/drizzle-orm';
import { type AnyPgColumn, alias, QueryBuilder, union } from '@vritti/api-sdk/drizzle-pg-core';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import type { CurrencyAmountDto } from '@vritti/api-sdk/money';
import { computedAdditional, type SelectPageOptions } from '@vritti/api-sdk/select';
import {
  categories,
  type DisplayUnitRatios,
  displayUnitRatios,
  hasSupplierItem,
  type InventoryItem,
  type InventoryItemType,
  inexactConversion,
  inventoryItemLedger,
  inventoryItemLocations,
  inventoryItemLots,
  inventoryItemMrps,
  inventoryItemQuants,
  inventoryItemSites,
  inventoryItems,
  inventoryItemUomConversions,
  inventoryStockLevels,
  itemOnHandAtSite,
  itemOnOrderAtSite,
  itemStockAtSite,
  locations,
  needsOrderingSql,
  type PurchasingGroupNames,
  purchaseItems,
  purchaseOrderItems,
  purchasingGroupNamesSql,
  type ReplenishmentMethod,
  type SiteItemStatus,
  type SiteStockLocation,
  type SiteStockStatusSql,
  type StockStatus,
  siteOnOrder,
  siteOnOrderByItem,
  siteOnOrderJoin,
  siteStockByItem,
  siteStockLocations,
  siteStockOnHand,
  siteStockStatus,
  siteStockStatusMatchesSql,
  siteStockValue,
  stockAdjustments,
  stockStatusReadsOnOrder,
  stockStatusSql,
  stockTransfers,
  supplierItemPrices,
  supplierItems,
  taxClasses,
  uom,
} from '@/db/schema';

export type InventoryItemNames = {
  uomSymbol: string;
  uomAllowDecimal: boolean;
  displayUomSymbol: string;
  categoryName: string;
  taxClassName: string;
};

type TableRow = InventoryItem & InventoryItemNames;

export type InventoryItemSelectFilters = {
  excludeOnSupplierId?: string;
  notAtSiteId?: string;
  // Only the items of one of these types, e.g. the packaging an order goes out in
  types?: InventoryItemType[];
};

export type SiteInventoryItemSelectFilters = {
  siteId: string;
  stockStatus?: string[];
  categoryIds?: string[];
  notOnPurchaseId?: string;
};

export type SupplierSiteInventoryItemSelectFilters = SiteInventoryItemSelectFilters & {
  supplierId: string;
  siteRequires: boolean;
};

// The purchase and site a candidate list is for: the items the site carries that the purchase does not hold for it yet,
// the caller's purchasing groups' items first when they are limited to some
export type PurchaseCandidateScope = { siteId: string; purchaseId: string; purchasingGroupIds: string[] | null };

export type PurchaseCandidateRow = TableRow &
  PurchasingGroupNames & {
    purchasingGroupId: string | null;
    siteItemStatus: SiteItemStatus;
    blockedReason: string | null;
    replenishment: ReplenishmentMethod;
    reorderPoint: number | null;
    safetyStock: number | null;
    maxStock: number | null;
    onHand: number;
    stockValue: bigint;
    stockStatus: StockStatus;
    locations: SiteStockLocation[];
    displayUnitRatios: DisplayUnitRatios;
    onPoPrimaryQty: number;
    requestedPrimaryQty: number;
  };

// An item's stock at the site of the site item joined beside it; its on hand is a lateral join, read once per row
// however often the status, the filter and the columns use it
const siteItemStock = itemStockAtSite(inventoryItems.id, inventoryItemSites.siteId);
const siteItemOnHand = itemOnHandAtSite(inventoryItems.id, inventoryItemSites.siteId);

// What is on order for each item at the site of the site item joined beside it: per row for the values a page shows,
// and the whole site's added up once (joined, nothing where no site item is) for the Needs Purchase filter
const itemSiteOnOrder = itemOnOrderAtSite(inventoryItems.id, inventoryItemSites.siteId);
const itemSiteOnOrderJoin = {
  table: siteOnOrderByItem,
  on: siteOnOrderJoin(inventoryItems.id, inventoryItemSites.siteId),
};

// A candidate's stock status at the purchase's site and whether it needs ordering — what the candidate table's Status
// filter matches
export const purchaseCandidateStock: SiteStockStatusSql = {
  status: stockStatusSql(sql`${siteItemOnHand.onHand}`),
  needsOrdering: needsOrderingSql(sql`${siteItemOnHand.onHand}`, siteOnOrder),
};

// A master item's stock status at the joined site and whether it needs ordering — what the site stock table's Status
// filter matches
export const siteStockTableStock: SiteStockStatusSql = {
  status: siteStockStatus,
  needsOrdering: needsOrderingSql(siteStockOnHand, siteOnOrder),
};

export type OrgInventoryItemCounts = {
  conversionCount: number;
  mrpCount: number;
  supplierCount: number;
};

export type LegalEntityInventoryItemCounts = {
  supplierCount: number;
  mrpCount: number;
};

export type SiteInventoryItemCounts = {
  stockLevelCount: number;
  lotCount: number;
  locationCount: number;
  supplierCount: number;
  priceCount: number;
  movementCount: number;
  quantCount: number;
};

export type SiteStockTableRow = TableRow &
  PurchasingGroupNames & {
    atSite: boolean;
    siteItemStatus: SiteItemStatus | null;
    blockedReason: string | null;
    replenishment: ReplenishmentMethod | null;
    reorderPoint: number | null;
    safetyStock: number | null;
    maxStock: number | null;
    onHand: number;
    stockValue: bigint;
    stockStatus: StockStatus | null;
    locations: SiteStockLocation[];
    displayUnitRatios: DisplayUnitRatios;
    onPoPrimaryQty: number;
    requestedPrimaryQty: number;
    purchasingGroupId: string | null;
  };

// A UOM's family: the base unit it converts to, or itself when it is a base unit
const uomFamily = (unit: { id: AnyPgColumn; baseUnitId: AnyPgColumn }) => sql`coalesce(${unit.baseUnitId}, ${unit.id})`;

// The UOMs an inventory item can transact in: every UOM in its primary UOM's family, and every per-item conversion; by
// default those of the item read alongside
function allowedUomsOfItem(
  item: { id: AnyPgColumn | string; uomId: AnyPgColumn | string } = {
    id: inventoryItems.id,
    uomId: inventoryItems.uomId,
  },
) {
  const primaryUom = alias(uom, 'primary_uom');
  const familyUom = alias(uom, 'family_uom');
  return union(
    new QueryBuilder()
      .select({ uomId: familyUom.id })
      .from(familyUom)
      .innerJoin(primaryUom, eq(uomFamily(familyUom), uomFamily(primaryUom)))
      .where(eq(primaryUom.id, item.uomId)),
    new QueryBuilder()
      .select({ uomId: inventoryItemUomConversions.uomId })
      .from(inventoryItemUomConversions)
      .where(eq(inventoryItemUomConversions.inventoryItemId, item.id)),
  ).as('allowed_uoms');
}

// The symbol of the unit the inventory item read alongside is displayed in
const displayUomSymbol = () =>
  sql<string>`(${new QueryBuilder().select({ symbol: uom.symbol }).from(uom).where(eq(uom.id, inventoryItems.displayUomId))})`;

// Whether the site holds stock of the item in any of the given locations or anywhere below them
export function stockHeldUnderLocationsSql(locationIds: string[]): SQL {
  const picked = alias(locations, 'picked');
  return exists(
    new QueryBuilder()
      .select({ id: inventoryItemQuants.id })
      .from(inventoryItemQuants)
      .innerJoin(locations, eq(locations.id, inventoryItemQuants.locationId))
      .innerJoin(picked, and(inArray(picked.id, locationIds), sql`${locations.path} <@ ${picked.path}`))
      .where(and(eq(inventoryItemQuants.inventoryItemId, inventoryItems.id), gt(inventoryItemQuants.quantity, 0))),
  );
}

// Whether one of the sites carries the item
export function carriedAtSitesSql(siteIds: string[]): SQL {
  return exists(
    new QueryBuilder()
      .select({ id: inventoryItemSites.id })
      .from(inventoryItemSites)
      .where(
        and(eq(inventoryItemSites.inventoryItemId, inventoryItems.id), inArray(inventoryItemSites.siteId, siteIds)),
      ),
  );
}

@Injectable()
export class InventoryItemsDomainRepository extends PrimaryBaseRepository<typeof inventoryItems> {
  constructor(database: PrimaryDatabaseService) {
    super(database, inventoryItems);
  }

  // Inventory item options with their primary unit, leaving out the items a site already carries or a supplier already
  // has in every unit they allow, when one is named
  findForSelectOptions(page: SelectPageOptions, filters: InventoryItemSelectFilters) {
    return this.findForSelect({
      ...this.itemSelect(page),
      joins: [this.uomJoin()],
      additionals: { allowed: this.unitFields() },
      conditions: this.itemConditions(filters),
    });
  }

  // A site's inventory item options, each with its stock there against its levels, how the site carries it and the
  // ratios to the item's display unit; the stock's value and the stock in the display unit are the service's
  findForSiteSelectOptions(page: SelectPageOptions, filters: SiteInventoryItemSelectFilters) {
    return this.findForSelect({
      ...this.itemSelect(page),
      joins: this.siteJoins(filters),
      additionals: { allowed: this.siteFields() },
      conditions: this.siteConditions(filters),
    });
  }

  // A site's inventory item options for a supplier: the site's fields, whether the legal entity set the item up as the
  // supplier's and whether the site buys it only from suppliers set up for it, leaving out the others where the site's
  // rules require them — every item while the site's own rule is on, else the ones it ties to it
  findForSupplierSiteSelectOptions(page: SelectPageOptions, filters: SupplierSiteInventoryItemSelectFilters) {
    const supplied = hasSupplierItem(filters.supplierId, inventoryItems.id);
    return this.findForSelect({
      ...this.itemSelect(page),
      joins: this.siteJoins(filters),
      additionals: {
        allowed: {
          ...this.siteFields(),
          suppliedBySupplier: sql<boolean>`${supplied}`,
          supplierItemsRequired: filters.siteRequires
            ? sql<boolean>`true`
            : sql<boolean>`${inventoryItemSites.supplierItemsRequired}`,
        },
      },
      conditions: [
        ...this.siteConditions(filters),
        filters.siteRequires ? supplied : (or(eq(inventoryItemSites.supplierItemsRequired, false), supplied) as SQL),
      ],
    });
  }

  // The UOMs an item can transact in: its primary UOM's family and every per-item conversion
  async findAllowedUomIds(inventoryItemId: string): Promise<string[]> {
    const allowedUoms = allowedUomsOfItem();
    const rows = await this.db
      .select({ uomId: allowedUoms.uomId })
      .from(inventoryItems)
      .crossJoinLateral(allowedUoms)
      .where(eq(inventoryItems.id, inventoryItemId));
    return rows.map((row) => row.uomId);
  }

  // The UOMs each of the inventory items can transact in: its primary UOM's family and every per-item conversion
  async findAllowedUomIdsForItems(inventoryItemIds: string[]): Promise<Map<string, string[]>> {
    if (inventoryItemIds.length === 0) return new Map();
    const allowedUoms = allowedUomsOfItem();
    const rows = await this.db
      .select({ inventoryItemId: inventoryItems.id, uomId: allowedUoms.uomId })
      .from(inventoryItems)
      .crossJoinLateral(allowedUoms)
      .where(inArray(inventoryItems.id, inventoryItemIds));
    const byItem = new Map<string, string[]>();
    for (const row of rows) byItem.set(row.inventoryItemId, [...(byItem.get(row.inventoryItemId) ?? []), row.uomId]);
    return byItem;
  }

  // The UOMs an inventory item can transact in once its primary UOM is the given one: that UOM's family and every
  // per-item conversion
  async findAllowedUomIdsFor(inventoryItemId: string, primaryUomId: string): Promise<string[]> {
    const allowedUoms = allowedUomsOfItem({ id: inventoryItemId, uomId: primaryUomId });
    const rows = await this.db.select({ uomId: allowedUoms.uomId }).from(allowedUoms);
    return rows.map((row) => row.uomId);
  }

  // Returns paginated inventory items with their unit's symbol
  async findAllWithUom(options?: { where?: SQL; orderBy?: SQL[]; limit?: number; offset?: number }): Promise<{
    result: (typeof inventoryItems.$inferSelect & {
      uomSymbol: string;
      uomAllowDecimal: boolean;
      displayUomSymbol: string;
      categoryName: string;
      taxClassName: string;
    })[];
    count: number;
  }> {
    return this.findAllAndCount({
      select: {
        ...inventoryItems,
        uomSymbol: uom.symbol,
        uomAllowDecimal: uom.allowDecimal,
        displayUomSymbol: displayUomSymbol(),
        categoryName: sql<string>`(
          SELECT c.name
          FROM ${categories} c
          WHERE c.id = ${inventoryItems.categoryId}
        )`,
        taxClassName: sql<string>`(
          SELECT t.name
          FROM ${taxClasses} t
          WHERE t.id = ${inventoryItems.taxClassId}
        )`,
      },
      joins: [{ table: uom, on: eq(inventoryItems.uomId, uom.id), type: 'inner' }],
      where: options?.where,
      orderBy: options?.orderBy,
      limit: options?.limit,
      offset: options?.offset,
    });
  }

  // Returns up to limit+1 inventory items with their unit's symbol for keyset pagination
  async findKeysetWithUom(options: { where?: SQL; orderBy: SQL[]; limit: number }): Promise<{
    rows: (typeof inventoryItems.$inferSelect & {
      uomSymbol: string;
      uomAllowDecimal: boolean;
      displayUomSymbol: string;
      categoryName: string;
      taxClassName: string;
    })[];
    hasMore: boolean;
  }> {
    return this.findKeyset({
      select: {
        ...inventoryItems,
        uomSymbol: uom.symbol,
        uomAllowDecimal: uom.allowDecimal,
        displayUomSymbol: displayUomSymbol(),
        categoryName: sql<string>`(
          SELECT c.name
          FROM ${categories} c
          WHERE c.id = ${inventoryItems.categoryId}
        )`,
        taxClassName: sql<string>`(
          SELECT t.name
          FROM ${taxClasses} t
          WHERE t.id = ${inventoryItems.taxClassId}
        )`,
      },
      joins: [{ table: uom, on: eq(inventoryItems.uomId, uom.id) }],
      where: options.where,
      orderBy: options.orderBy,
      limit: options.limit,
    });
  }

  // Returns a single inventory item with its unit's symbol and its category and tax class names
  async findByIdWithUomAndCategory(id: string): Promise<
    | (typeof inventoryItems.$inferSelect & {
        uomSymbol: string;
        uomAllowDecimal: boolean;
        displayUomSymbol: string;
        categoryName: string;
        taxClassName: string;
      })
    | null
  > {
    const [row] = await this.db
      .select({
        ...getColumns(inventoryItems),
        uomSymbol: uom.symbol,
        uomAllowDecimal: uom.allowDecimal,
        displayUomSymbol: displayUomSymbol(),
        categoryName: categories.name,
        taxClassName: taxClasses.name,
      })
      .from(inventoryItems)
      .innerJoin(uom, eq(inventoryItems.uomId, uom.id))
      .innerJoin(categories, eq(inventoryItems.categoryId, categories.id))
      .innerJoin(taxClasses, eq(inventoryItems.taxClassId, taxClasses.id))
      .where(eq(inventoryItems.id, id))
      .limit(1);

    return row ?? null;
  }

  // Counts the rows each tab of the org's item detail page lists, throwing when the item is out of reach
  async findOrgCountsOrThrow(id: string): Promise<OrgInventoryItemCounts> {
    const counts = await this.findById<OrgInventoryItemCounts>(id, { select: this.orgCounts() });
    if (!counts) throw new NotFoundException('Inventory item not found.');
    return counts;
  }

  // Counts the rows each tab of a legal entity's item detail page lists, throwing when the item is out of reach
  async findLegalEntityCountsOrThrow(id: string): Promise<LegalEntityInventoryItemCounts> {
    const counts = await this.findById<LegalEntityInventoryItemCounts>(id, { select: this.legalEntityCounts() });
    if (!counts) throw new NotFoundException('Inventory item not found.');
    return counts;
  }

  // Counts the rows each tab of a site's item detail page lists, throwing when the item is out of reach
  async findSiteCountsOrThrow(id: string): Promise<SiteInventoryItemCounts> {
    const counts = await this.findById<SiteInventoryItemCounts>(id, { select: this.siteCounts() });
    if (!counts) throw new NotFoundException('Inventory item not found.');
    return counts;
  }

  // Org-wide master list (no site filter — RLS scopes to org). Alias of findAllWithUom for the master table.
  findForOrgTable(options?: { where?: SQL; orderBy?: SQL[]; limit?: number; offset?: number }): Promise<{
    result: TableRow[];
    count: number;
  }> {
    return this.findAllWithUom(options);
  }

  // Counts the rows the org item detail page's tabs list: its UOM conversions, its MRPs and every supplier carrying it
  private orgCounts() {
    return {
      conversionCount: this.db.$count(
        inventoryItemUomConversions,
        eq(inventoryItemUomConversions.inventoryItemId, inventoryItems.id),
      ),
      mrpCount: this.db.$count(inventoryItemMrps, eq(inventoryItemMrps.inventoryItemId, inventoryItems.id)),
      supplierCount: this.db.$count(supplierItems, eq(supplierItems.inventoryItemId, inventoryItems.id)),
    };
  }

  // Counts the rows a legal entity's item detail page's tabs list: the suppliers carrying it and its MRPs; RLS narrows the
  // suppliers to the legal entity's
  private legalEntityCounts() {
    return {
      supplierCount: this.db.$count(supplierItems, eq(supplierItems.inventoryItemId, inventoryItems.id)),
      mrpCount: this.db.$count(inventoryItemMrps, eq(inventoryItemMrps.inventoryItemId, inventoryItems.id)),
    };
  }

  // Counts the rows a site's item detail page's tabs list: its stock by location, lots, location setups, suppliers, the
  // site's override and its purchasing organizations' price rows, movements and quants; RLS narrows each to the request's
  // site
  private siteCounts() {
    return {
      stockLevelCount: this.db.$count(
        inventoryStockLevels,
        eq(inventoryStockLevels.inventoryItemId, inventoryItems.id),
      ),
      lotCount: this.db.$count(inventoryItemLots, eq(inventoryItemLots.inventoryItemId, inventoryItems.id)),
      locationCount: this.db.$count(
        inventoryItemLocations,
        eq(inventoryItemLocations.inventoryItemId, inventoryItems.id),
      ),
      supplierCount: this.db.$count(supplierItems, eq(supplierItems.inventoryItemId, inventoryItems.id)),
      priceCount: this.db.$count(
        supplierItemPrices,
        inArray(
          supplierItemPrices.supplierItemId,
          new QueryBuilder()
            .select({ id: supplierItems.id })
            .from(supplierItems)
            .where(eq(supplierItems.inventoryItemId, inventoryItems.id)),
        ),
      ),
      movementCount: this.db.$count(inventoryItemLedger, eq(inventoryItemLedger.inventoryItemId, inventoryItems.id)),
      quantCount: this.db.$count(inventoryItemQuants, eq(inventoryItemQuants.inventoryItemId, inventoryItems.id)),
    };
  }

  // The site stock table's joins: the site item, its stock and, when the filter reads it, what is on order
  private siteStockTableJoins(withOnOrder: boolean) {
    return [
      { table: inventoryItemSites, on: eq(inventoryItemSites.inventoryItemId, inventoryItems.id) },
      { table: siteStockByItem, on: eq(siteStockByItem.inventoryItemId, inventoryItems.id) },
      ...(withOnOrder ? [itemSiteOnOrderJoin] : []),
    ];
  }

  // The master columns every scope's table shows, with the names its foreign keys point at
  private tableColumns() {
    return {
      ...getColumns(inventoryItems),
      uomSymbol: sql<string>`(${this.db
        .select({ symbol: uom.symbol })
        .from(uom)
        .where(eq(uom.id, inventoryItems.uomId))})`,
      uomAllowDecimal: sql<boolean>`(${this.db
        .select({ allowDecimal: uom.allowDecimal })
        .from(uom)
        .where(eq(uom.id, inventoryItems.uomId))})`,
      displayUomSymbol: displayUomSymbol(),
      categoryName: sql<string>`(${this.db
        .select({ name: categories.name })
        .from(categories)
        .where(eq(categories.id, inventoryItems.categoryId))})`,
      taxClassName: sql<string>`(${this.db
        .select({ name: taxClasses.name })
        .from(taxClasses)
        .where(eq(taxClasses.id, inventoryItems.taxClassId))})`,
    };
  }

  // Every master item with how the site carries it, when it does, the stock the site holds of it by location and its
  // stock status; RLS narrows the site items and quants to the request's site
  async findForSiteStockTable(options: {
    // Whether the filter reads what is on order, which joins the site's on-order totals
    withOnOrder: boolean;
    where?: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: SiteStockTableRow[]; count: number }> {
    return this.findAllAndCount<SiteStockTableRow>({
      select: {
        ...this.tableColumns(),
        atSite: sql<boolean>`${inventoryItemSites.id} IS NOT NULL`,
        siteItemStatus: inventoryItemSites.status,
        blockedReason: inventoryItemSites.blockedReason,
        replenishment: inventoryItemSites.replenishment,
        reorderPoint: inventoryItemSites.reorderPoint,
        safetyStock: inventoryItemSites.safetyStock,
        maxStock: inventoryItemSites.maxStock,
        onHand: sql<number>`${siteStockOnHand}`.mapWith(Number),
        stockValue: sql<bigint>`${siteStockValue}`.mapWith(BigInt),
        stockStatus: siteStockStatus,
        locations: siteStockLocations,
        displayUnitRatios: displayUnitRatios(),
        onPoPrimaryQty: itemSiteOnOrder.onPo,
        requestedPrimaryQty: itemSiteOnOrder.requested,
        purchasingGroupId: inventoryItemSites.purchasingGroupId,
        ...purchasingGroupNamesSql(inventoryItemSites.purchasingGroupId),
      },
      joins: this.siteStockTableJoins(options.withOnOrder),
      where: options.where,
      orderBy: options.orderBy,
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Every item the site stock table's filters match that the site carries, minus the excluded ones
  async findSiteStockTableCarriedIds(options: {
    withOnOrder: boolean;
    where?: SQL;
    excludedIds: string[];
  }): Promise<string[]> {
    const rows = await this.findAllWithSelect<{ id: string }>({
      select: { id: inventoryItems.id },
      joins: this.siteStockTableJoins(options.withOnOrder),
      where: and(
        isNotNull(inventoryItemSites.id),
        options.excludedIds.length > 0 ? notInArray(inventoryItems.id, options.excludedIds) : undefined,
        options.where,
      ),
    });
    return rows.map((row) => row.id);
  }

  // Returns a page of a purchase's candidates at a site — the items the site carries that the purchase does not hold for
  // it yet — each with its stock and levels there and what is already on order for it, filtered and ordered by
  // already-built clauses after the purchasing group's items
  findPurchaseCandidates(
    scope: PurchaseCandidateScope,
    options: { withOnOrder: boolean; where?: SQL; orderBy: SQL[]; limit: number; offset: number },
  ): Promise<{ result: PurchaseCandidateRow[]; count: number }> {
    return this.findAllAndCount<PurchaseCandidateRow>({
      select: {
        ...this.tableColumns(),
        siteItemStatus: inventoryItemSites.status,
        blockedReason: inventoryItemSites.blockedReason,
        replenishment: inventoryItemSites.replenishment,
        reorderPoint: inventoryItemSites.reorderPoint,
        safetyStock: inventoryItemSites.safetyStock,
        maxStock: inventoryItemSites.maxStock,
        onHand: sql<number>`${siteItemOnHand.onHand}`.mapWith(Number),
        stockValue: sql<bigint>`${siteItemStock.value}`.mapWith(BigInt),
        stockStatus: purchaseCandidateStock.status,
        locations: siteItemStock.locations,
        displayUnitRatios: displayUnitRatios(),
        onPoPrimaryQty: itemSiteOnOrder.onPo,
        requestedPrimaryQty: itemSiteOnOrder.requested,
        purchasingGroupId: inventoryItemSites.purchasingGroupId,
        ...purchasingGroupNamesSql(inventoryItemSites.purchasingGroupId),
      },
      joins: [
        { table: inventoryItemSites, on: eq(inventoryItemSites.inventoryItemId, inventoryItems.id), type: 'inner' },
        { table: siteItemOnHand, on: undefined, lateral: true, type: 'inner' },
        ...(options.withOnOrder ? [itemSiteOnOrderJoin] : []),
      ],
      where: and(this.candidateScope(scope), options.where),
      orderBy: scope.purchasingGroupIds
        ? [sql`${inArray(inventoryItemSites.purchasingGroupId, scope.purchasingGroupIds)} desc`, ...options.orderBy]
        : options.orderBy,
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Returns a unit's symbol and whether it can be counted in fractions
  async findUnit(uomId: string): Promise<Pick<InventoryItemNames, 'uomSymbol' | 'uomAllowDecimal'>> {
    const [row] = await this.db
      .select({ uomSymbol: uom.symbol, uomAllowDecimal: uom.allowDecimal })
      .from(uom)
      .where(eq(uom.id, uomId));
    return row;
  }

  // Returns category name for a given category ID
  async findCategoryName(categoryId: string): Promise<string> {
    const [row] = await this.db.select({ name: categories.name }).from(categories).where(eq(categories.id, categoryId));
    return row.name;
  }

  // Returns the tax class name for a given tax class ID
  async findTaxClassName(taxClassId: string): Promise<string> {
    const [row] = await this.db.select({ name: taxClasses.name }).from(taxClasses).where(eq(taxClasses.id, taxClassId));
    return row.name;
  }

  // Returns a set of inventory item IDs that have at least one non-cascading reference
  async findReferencedIds(ids: string[]): Promise<Set<string>> {
    if (ids.length === 0) return new Set();
    const [adj, transfers, poItems] = await Promise.all([
      this.db
        .select({ id: stockAdjustments.inventoryItemId })
        .from(stockAdjustments)
        .where(inArray(stockAdjustments.inventoryItemId, ids)),
      this.db
        .select({ id: stockTransfers.inventoryItemId })
        .from(stockTransfers)
        .where(inArray(stockTransfers.inventoryItemId, ids)),
      this.db
        .select({ id: purchaseOrderItems.inventoryItemId })
        .from(purchaseOrderItems)
        .where(inArray(purchaseOrderItems.inventoryItemId, ids)),
    ]);
    const referenced = new Set<string>();
    for (const row of [...adj, ...transfers, ...poItems]) {
      if (row.id) referenced.add(row.id);
    }
    return referenced;
  }

  // Counts non-cascading references for a specific inventory item
  async countReferences(id: string): Promise<{
    stockAdjustments: number;
    stockTransfers: number;
    purchaseOrderItems: number;
  }> {
    const [adjResult, transferResult, poResult] = await Promise.all([
      this.db
        .select({ count: sql<number>`count(*)` })
        .from(stockAdjustments)
        .where(eq(stockAdjustments.inventoryItemId, id)),
      this.db
        .select({ count: sql<number>`count(*)` })
        .from(stockTransfers)
        .where(eq(stockTransfers.inventoryItemId, id)),
      this.db
        .select({ count: sql<number>`count(*)` })
        .from(purchaseOrderItems)
        .where(eq(purchaseOrderItems.inventoryItemId, id)),
    ]);
    return {
      stockAdjustments: Number(adjResult[0]?.count ?? 0),
      stockTransfers: Number(transferResult[0]?.count ?? 0),
      purchaseOrderItems: Number(poResult[0]?.count ?? 0),
    };
  }

  // Returns the symbols of the item's units whose conversions would not come exactly to the given primary unit: to 3
  // decimals, or to a whole number of it where it takes no decimals
  async findInexactConversionSymbols(id: string, primaryUomId: string): Promise<string[]> {
    const primaryUom = alias(uom, 'primary_uom');
    const rows = await this.db
      .select({ symbol: uom.symbol })
      .from(inventoryItemUomConversions)
      .innerJoin(uom, eq(uom.id, inventoryItemUomConversions.uomId))
      .innerJoin(primaryUom, eq(primaryUom.id, primaryUomId))
      .where(and(eq(inventoryItemUomConversions.inventoryItemId, id), inexactConversion(primaryUom.allowDecimal)));
    return rows.map((row) => row.symbol);
  }

  // The items the site carries that the purchase does not hold for it yet, read with the joined site item
  private candidateScope(scope: PurchaseCandidateScope): SQL | undefined {
    const onPurchase = new QueryBuilder()
      .select({ id: purchaseItems.id })
      .from(purchaseItems)
      .where(
        and(
          eq(purchaseItems.purchaseId, scope.purchaseId),
          eq(purchaseItems.siteId, scope.siteId),
          eq(purchaseItems.inventoryItemId, inventoryItems.id),
        ),
      );
    return and(eq(inventoryItemSites.siteId, scope.siteId), notExists(onPurchase));
  }

  // What every inventory item picker lists by: the item's id and name, with its SKU or tracking as the description and
  // grouped by category when asked
  private itemSelect(page: SelectPageOptions) {
    return {
      ...page,
      value: { default: 'id', allowed: { id: inventoryItems.id } },
      label: { default: 'name', allowed: { name: inventoryItems.name } },
      description: { default: null, allowed: { sku: inventoryItems.sku, tracking: inventoryItems.tracking } },
      groupId: {
        default: null,
        allowed: {
          categoryId: {
            value: inventoryItems.categoryId,
            groups: { table: categories, id: categories.id, label: categories.name },
          },
        },
      },
      orderBy: { default: 'name', allowed: { name: inventoryItems.name, sku: inventoryItems.sku } },
    };
  }

  // The join to the item's primary unit
  private uomJoin() {
    return { table: uom, on: eq(inventoryItems.uomId, uom.id), type: 'inner' as const };
  }

  // The primary unit every inventory item picker may return
  private unitFields() {
    return { uomSymbol: uom.symbol, allowDecimal: uom.allowDecimal };
  }

  // excludeOnSupplierId leaves out the items the supplier has in every unit they allow, notAtSiteId those the site
  // carries
  private itemConditions(filters: InventoryItemSelectFilters): SQL[] {
    const conditions: SQL[] = [];
    if (filters.types?.length) conditions.push(inArray(inventoryItems.type, filters.types));
    if (filters.notAtSiteId) {
      const atSite = this.db
        .select({ id: inventoryItemSites.id })
        .from(inventoryItemSites)
        .where(
          and(
            eq(inventoryItemSites.inventoryItemId, inventoryItems.id),
            eq(inventoryItemSites.siteId, filters.notAtSiteId),
          ),
        );
      conditions.push(notExists(atSite));
    }
    if (filters.excludeOnSupplierId) {
      const allowedUoms = allowedUomsOfItem();
      const onSupplier = new QueryBuilder()
        .select({ id: supplierItems.id })
        .from(supplierItems)
        .where(
          and(
            eq(supplierItems.supplierId, filters.excludeOnSupplierId),
            eq(supplierItems.inventoryItemId, inventoryItems.id),
            eq(supplierItems.uomId, allowedUoms.uomId),
          ),
        );
      conditions.push(
        exists(new QueryBuilder().select({ uomId: allowedUoms.uomId }).from(allowedUoms).where(notExists(onSupplier))),
      );
    }
    return conditions;
  }

  // The joins a site picker reads through: the item's unit, its site item (only the items the site carries) and, for the
  // Needs Purchase status, what the whole site has on order
  private siteJoins(filters: SiteInventoryItemSelectFilters) {
    return [
      this.uomJoin(),
      {
        table: inventoryItemSites,
        on: eq(inventoryItemSites.inventoryItemId, inventoryItems.id),
        type: 'inner' as const,
      },
      { table: siteItemOnHand, on: undefined, lateral: true, type: 'inner' as const },
      ...(filters.stockStatus && stockStatusReadsOnOrder(filters.stockStatus)
        ? [{ ...itemSiteOnOrderJoin, type: 'left' as const }]
        : []),
    ];
  }

  // The fields a site picker may return: the unit, the stock against its levels and how the site carries the item —
  // each row's stock read per item, so a page adds up only its own items' stock — with the stock's value in minor units
  // and the ratios to the display unit as the inputs of stockValue and display
  private siteFields() {
    return {
      ...this.unitFields(),
      onHand: sql<number>`${siteItemOnHand.onHand}`.mapWith(Number),
      siteItemStatus: sql<SiteItemStatus>`${inventoryItemSites.status}`,
      blockedReason: sql<string | null>`${inventoryItemSites.blockedReason}`,
      replenishment: sql<ReplenishmentMethod>`${inventoryItemSites.replenishment}`,
      safetyStock: sql<number | null>`${inventoryItemSites.safetyStock}`.mapWith(Number),
      reorderPoint: sql<number | null>`${inventoryItemSites.reorderPoint}`.mapWith(Number),
      maxStock: sql<number | null>`${inventoryItemSites.maxStock}`.mapWith(Number),
      stockStatus: stockStatusSql(sql`${siteItemOnHand.onHand}`),
      stockValueMinor: siteItemStock.value,
      stockValue: computedAdditional<CurrencyAmountDto>({ needs: ['stockValueMinor'] }),
      locations: siteItemStock.locations,
      onPoPrimaryQty: itemSiteOnOrder.onPo,
      requestedPrimaryQty: itemSiteOnOrder.requested,
      displayUnitRatios: displayUnitRatios(),
      display: computedAdditional<object>({
        needs: [
          'displayUnitRatios',
          'onHand',
          'safetyStock',
          'reorderPoint',
          'maxStock',
          'locations',
          'onPoPrimaryQty',
          'requestedPrimaryQty',
        ],
      }),
    };
  }

  // The site's items, narrowed to the stock statuses and categories asked for and leaving out those already on a purchase
  private siteConditions(filters: SiteInventoryItemSelectFilters): SQL[] {
    const conditions: SQL[] = [eq(inventoryItemSites.siteId, filters.siteId)];
    if (filters.stockStatus?.length) {
      const onHand = sql`${siteItemOnHand.onHand}`;
      conditions.push(
        siteStockStatusMatchesSql(filters.stockStatus, {
          status: stockStatusSql(onHand),
          needsOrdering: needsOrderingSql(onHand, siteOnOrder),
        }),
      );
    }
    if (filters.categoryIds?.length) conditions.push(inArray(inventoryItems.categoryId, filters.categoryIds));
    if (filters.notOnPurchaseId) {
      const onPurchase = this.db
        .select({ id: purchaseItems.id })
        .from(purchaseItems)
        .where(
          and(
            eq(purchaseItems.purchaseId, filters.notOnPurchaseId),
            eq(purchaseItems.siteId, filters.siteId),
            eq(purchaseItems.inventoryItemId, inventoryItems.id),
          ),
        );
      conditions.push(notExists(onPurchase));
    }
    return conditions;
  }
}

export type SiteInventoryItemSelectResult = Awaited<
  ReturnType<InventoryItemsDomainRepository['findForSiteSelectOptions']>
>;
