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
import { alias, QueryBuilder } from '@vritti/api-sdk/drizzle-pg-core';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import type { CurrencyAmountDto } from '@vritti/api-sdk/money';
import { computedAdditional, type SelectPageOptions } from '@vritti/api-sdk/select';
import {
  categories,
  currentSiteId,
  type DisplayUnitRatios,
  deliveryPackageMaterials,
  deliveryPackages,
  displayUnitRatios,
  type FigureUnit,
  type InventoryItem,
  type InventoryItemType,
  InventoryItemTypeValues,
  InventoryTrackingValues,
  inexactConversion,
  inventoryItemLedger,
  inventoryItemLocations,
  inventoryItemLots,
  inventoryItemMrps,
  inventoryItemQuants,
  inventoryItemSites,
  inventoryItemSourcingRules,
  inventoryItems,
  inventoryItemUomConversions,
  inventoryStockLevels,
  itemOnHandAtSite,
  itemOnOrderAtSite,
  itemQuotable,
  itemStockAtSite,
  itemUnits,
  LocationRoleValues,
  locations,
  needsOrderingSql,
  orderItemComponents,
  orderItems,
  type PurchasingGroupNames,
  packagingTypeItems,
  purchaseItems,
  purchaseOrderItems,
  purchasingGroupNamesSql,
  type ReplenishmentMethod,
  rowIsReferenced,
  type SiteItemStatus,
  type SiteStockLocation,
  type SiteStockStatusSql,
  type StockStatus,
  siteItemRemovableSql,
  siteItemStockValue,
  siteItemUsageSql,
  siteOnOrder,
  siteOnOrderByItem,
  siteOnOrderJoin,
  siteStockByItem,
  siteStockInTransit,
  siteStockLocations,
  siteStockOnHand,
  siteStockStatus,
  siteStockStatusMatchesSql,
  stockAdjustments,
  stockStatusReadsOnOrder,
  stockStatusSql,
  supplierItemPrices,
  supplierItems,
  suppliesItem,
  taxClasses,
  uom,
  uomMeasures,
} from '@/db/schema';

export type InventoryItemNames = {
  uomSymbol: string;
  uomDecimals: number;
  displayUomSymbol: string;
  categoryName: string;
  taxClassName: string;
};

type TableRow = InventoryItem & InventoryItemNames;

export type InventoryItemSelectFilters = {
  excludeOnSupplierId?: string;
  notAtSiteId?: string;
  // Only the items this site carries, e.g. those staff can add to the site's order
  atSiteId?: string;
  // Leaves out the items a line of this order is made of already, e.g. those staff can still add to it
  notOnOrderId?: string;
  quotableOnQuotationId?: string;
  // Only the items of one of these types, e.g. the packaging an order goes out in
  types?: InventoryItemType[];
  // The site whose free stock of each item the picker may ask for
  stockAtSiteId?: string;
};

export type SiteInventoryItemSelectFilters = {
  siteId: string;
  stockStatus?: string[];
  categoryIds?: string[];
  notOnPurchaseId?: string;
};

export type SupplierSiteInventoryItemSelectFilters = SiteInventoryItemSelectFilters & {
  // The legal entity of the site, which decides what one of our own sites offers it
  buyerLegalEntityId: string;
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
    inTransit: number;
    onPoPrimaryQty: number;
    requestedPrimaryQty: number;
    committedPrimaryQty: number;
  };

export type SiteItemCandidateRow = Pick<InventoryItem, 'id' | 'name' | 'sku' | 'type'> & {
  categoryName: string;
  uomSymbol: string;
  uomDecimals: number;
};

export type PackageMaterialCandidateRow = {
  inventoryItemId: string;
  name: string;
  sku: string | null;
  uomSymbol: string | null;
  decimals: number | null;
  freeStock: number;
  inPackage: number;
};

// An item's stock free to take at the site of the package joined beside it: what its quants there hold beyond what is
// reserved, stock waiting in a shipping location or in transit left out as findFreeStockAtSite leaves it; 0 where the
// site holds none
export const packageMaterialFreeStock = sql<number>`coalesce((${new QueryBuilder()
  .select({ free: sql`sum(${inventoryItemQuants.quantity} - ${inventoryItemQuants.reservedQuantity})` })
  .from(inventoryItemQuants)
  .innerJoin(locations, eq(inventoryItemQuants.locationId, locations.id))
  .where(
    and(
      eq(inventoryItemQuants.siteId, deliveryPackages.siteId),
      eq(inventoryItemQuants.inventoryItemId, inventoryItems.id),
      gt(inventoryItemQuants.quantity, 0),
      notInArray(locations.locationRole, [LocationRoleValues.SHIPPING, LocationRoleValues.TRANSIT]),
    ),
  )}), 0)`
  .mapWith(Number)
  .as('free_stock');

// How much of an item the package joined beside it already holds as material; 0 when it holds none
const packageMaterialInPackage = sql<number>`coalesce((${new QueryBuilder()
  .select({ held: sql`sum(${deliveryPackageMaterials.quantity})` })
  .from(deliveryPackageMaterials)
  .where(
    and(
      eq(deliveryPackageMaterials.deliveryPackageId, deliveryPackages.id),
      eq(deliveryPackageMaterials.inventoryItemId, inventoryItems.id),
    ),
  )}), 0)`
  .mapWith(Number)
  .as('in_package');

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
  sourcingRuleCount: number;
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
    inTransit: number;
    onPoPrimaryQty: number;
    requestedPrimaryQty: number;
    committedPrimaryQty: number;
    purchasingGroupId: string | null;
    canDelete: boolean;
  };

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
  // has in every unit they allow, when one is named. With a site named for stock, the picker may also ask for each
  // item's free stock there, which the app layer reads from the quants
  findForSelectOptions(page: SelectPageOptions, filters: InventoryItemSelectFilters) {
    return this.findForSelect({
      ...this.itemSelect(page),
      joins: [this.uomJoin()],
      additionals: {
        allowed: filters.stockAtSiteId
          ? { ...this.unitFields(), freeStock: computedAdditional<number>() }
          : this.unitFields(),
      },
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

  // A site's inventory item options for a supplier: the site's fields, whether the supplier sells the item to the site
  // (one of our sites in its legal entity carrying it, any other supplier a supplier item) and whether the site buys it
  // only from suppliers set up for it, leaving out the others where the site's rules require them — every item while the
  // site's own rule is on, else the ones it ties to it
  findForSupplierSiteSelectOptions(page: SelectPageOptions, filters: SupplierSiteInventoryItemSelectFilters) {
    const supplied = suppliesItem(filters.supplierId, inventoryItems.id, filters.buyerLegalEntityId);
    return this.findForSelect({
      ...this.itemSelect(page),
      joins: this.siteJoins(filters),
      additionals: {
        allowed: {
          ...this.siteFields(),
          suppliedBySupplier: sql<boolean>`${supplied}`,
          sourcingRulesRequired: filters.siteRequires
            ? sql<boolean>`true`
            : sql<boolean>`${inventoryItemSites.sourcingRulesRequired}`,
        },
      },
      conditions: [
        ...this.siteConditions(filters),
        filters.siteRequires ? supplied : (or(eq(inventoryItemSites.sourcingRulesRequired, false), supplied) as SQL),
      ],
    });
  }

  // Returns the units an item can use
  async findAllowedUomIds(inventoryItemId: string): Promise<string[]> {
    const allowedUoms = itemUnits().as('allowed_uoms');
    const rows = await this.db
      .selectDistinct({ uomId: allowedUoms.uomId })
      .from(inventoryItems)
      .crossJoinLateral(allowedUoms)
      .where(eq(inventoryItems.id, inventoryItemId));
    return rows.map((row) => row.uomId);
  }

  // Returns the units each of the items can use
  async findAllowedUomIdsForItems(inventoryItemIds: string[]): Promise<Map<string, string[]>> {
    if (inventoryItemIds.length === 0) return new Map();
    const allowedUoms = itemUnits().as('allowed_uoms');
    const rows = await this.db
      .selectDistinct({ inventoryItemId: inventoryItems.id, uomId: allowedUoms.uomId })
      .from(inventoryItems)
      .crossJoinLateral(allowedUoms)
      .where(inArray(inventoryItems.id, inventoryItemIds));
    const byItem = new Map<string, string[]>();
    for (const row of rows) byItem.set(row.inventoryItemId, [...(byItem.get(row.inventoryItemId) ?? []), row.uomId]);
    return byItem;
  }

  // Returns the units an item can use once its primary unit is the given one
  async findAllowedUomIdsFor(inventoryItemId: string, primaryUomId: string): Promise<string[]> {
    const allowedUoms = itemUnits({ id: inventoryItemId, uomId: primaryUomId }).as('allowed_uoms');
    const rows = await this.db.selectDistinct({ uomId: allowedUoms.uomId }).from(allowedUoms);
    return rows.map((row) => row.uomId);
  }

  // Returns paginated inventory items with their unit's symbol
  async findAllWithUom(options?: { where?: SQL; orderBy?: SQL[]; limit?: number; offset?: number }): Promise<{
    result: (typeof inventoryItems.$inferSelect & {
      uomSymbol: string;
      uomDecimals: number;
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
        uomDecimals: uom.decimals,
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
      uomDecimals: number;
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
        uomDecimals: uom.decimals,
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
        uomDecimals: number;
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
        uomDecimals: uom.decimals,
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

  // Returns the units figures are entered in, by id, with what each measures and its size
  async findFigureUnits(uomIds: string[]): Promise<Map<string, FigureUnit>> {
    if (uomIds.length === 0) return new Map();
    const units = await this.db
      .select({
        id: uom.id,
        symbol: uom.symbol,
        measure: uomMeasures.standardCode,
        baseUomQty: uom.baseUomQty,
        uomQty: uom.uomQty,
        baseOffset: uom.baseOffset,
      })
      .from(uom)
      .leftJoin(uomMeasures, eq(uomMeasures.id, uom.measureId))
      .where(inArray(uom.id, uomIds));
    return new Map(units.map((unit) => [unit.id, unit]));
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
      // The suppliers the site has rules for, for the item (a site reads only its own rules; a supplier may hold several
      // over time)
      sourcingRuleCount: sql<number>`(${new QueryBuilder()
        .select({ count: sql`count(distinct ${inventoryItemSourcingRules.supplierId})::int` })
        .from(inventoryItemSourcingRules)
        .where(eq(inventoryItemSourcingRules.inventoryItemId, inventoryItems.id))})`.mapWith(Number),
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
      uomDecimals: sql<number>`(${this.db
        .select({ decimals: uom.decimals })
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
        stockValue: sql<bigint>`${siteItemStockValue}`.mapWith(BigInt),
        stockStatus: siteStockStatus,
        locations: siteStockLocations,
        displayUnitRatios: displayUnitRatios(),
        inTransit: sql<number>`${siteStockInTransit}`.mapWith(Number),
        onPoPrimaryQty: itemSiteOnOrder.onPo,
        requestedPrimaryQty: itemSiteOnOrder.requested,
        committedPrimaryQty: itemSiteOnOrder.committed,
        purchasingGroupId: inventoryItemSites.purchasingGroupId,
        ...purchasingGroupNamesSql(inventoryItemSites.purchasingGroupId),
        canDelete: sql<boolean>`(${inventoryItemSites.id} is not null and ${siteItemRemovableSql(
          siteItemUsageSql(inventoryItemSites.inventoryItemId, inventoryItemSites.siteId),
        )})`,
      },
      joins: this.siteStockTableJoins(options.withOnOrder),
      where: options.where,
      orderBy: options.orderBy,
      limit: options.limit,
      offset: options.offset,
    });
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
        stockValue: sql<bigint>`${siteItemStockValue}`.mapWith(BigInt),
        stockStatus: purchaseCandidateStock.status,
        locations: siteItemStock.locations,
        displayUnitRatios: displayUnitRatios(),
        inTransit: sql<number>`${siteItemStock.inTransit}`.mapWith(Number),
        onPoPrimaryQty: itemSiteOnOrder.onPo,
        requestedPrimaryQty: itemSiteOnOrder.requested,
        committedPrimaryQty: itemSiteOnOrder.committed,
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

  // Returns a page of the organization's items the request's site does not carry yet, each with its category and primary
  // unit, filtered and ordered by already-built clauses
  findSiteCandidates(options: {
    where?: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: SiteItemCandidateRow[]; count: number }> {
    const carriedHere = this.db
      .select({ id: inventoryItemSites.id })
      .from(inventoryItemSites)
      .where(
        and(eq(inventoryItemSites.inventoryItemId, inventoryItems.id), eq(inventoryItemSites.siteId, currentSiteId())),
      );
    return this.findAllAndCount<SiteItemCandidateRow>({
      select: {
        id: inventoryItems.id,
        name: inventoryItems.name,
        sku: inventoryItems.sku,
        type: inventoryItems.type,
        categoryName: categories.name,
        uomSymbol: uom.symbol,
        uomDecimals: uom.decimals,
      },
      joins: [
        { table: uom, on: eq(uom.id, inventoryItems.uomId), type: 'inner' },
        { table: categories, on: eq(categories.id, inventoryItems.categoryId), type: 'inner' },
      ],
      where: and(notExists(carriedHere), options.where),
      orderBy: options.orderBy,
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Returns a page of the material a package of the delivery can take — the Packaging items not tracked by serial number
  // — each with its free stock at the package's site and how much of it the package already holds, filtered and ordered
  // by already-built clauses; none when the package is not the delivery's
  findPackageMaterialCandidates(
    deliveryId: string,
    packageId: string,
    options: { where?: SQL; orderBy: SQL[]; limit: number; offset: number },
  ): Promise<{ result: PackageMaterialCandidateRow[]; count: number }> {
    return this.findAllAndCount<PackageMaterialCandidateRow>({
      select: {
        inventoryItemId: inventoryItems.id,
        name: inventoryItems.name,
        sku: inventoryItems.sku,
        uomSymbol: uom.symbol,
        decimals: uom.decimals,
        freeStock: packageMaterialFreeStock,
        inPackage: packageMaterialInPackage,
      },
      joins: [
        {
          table: deliveryPackages,
          on: and(eq(deliveryPackages.id, packageId), eq(deliveryPackages.outboundDeliveryId, deliveryId)),
          type: 'inner',
        },
        { table: uom, on: eq(inventoryItems.uomId, uom.id), type: 'left' },
      ],
      where: and(
        eq(inventoryItems.type, InventoryItemTypeValues.PACKAGING),
        notInArray(inventoryItems.tracking, [InventoryTrackingValues.SERIAL, InventoryTrackingValues.LOT_SERIAL]),
        options.where,
      ),
      orderBy: options.orderBy,
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Returns a unit's symbol and whether it can be counted in fractions
  async findUnit(uomId: string): Promise<Pick<InventoryItemNames, 'uomSymbol' | 'uomDecimals'>> {
    const [row] = await this.db
      .select({ uomSymbol: uom.symbol, uomDecimals: uom.decimals })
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
    const [adj, poItems] = await Promise.all([
      this.db
        .select({ id: stockAdjustments.inventoryItemId })
        .from(stockAdjustments)
        .where(inArray(stockAdjustments.inventoryItemId, ids)),
      this.db
        .select({ id: purchaseOrderItems.inventoryItemId })
        .from(purchaseOrderItems)
        .where(inArray(purchaseOrderItems.inventoryItemId, ids)),
    ]);
    const referenced = new Set<string>();
    for (const row of [...adj, ...poItems]) {
      if (row.id) referenced.add(row.id);
    }
    return referenced;
  }

  // Returns whether anything holds figures counted in the item's stock unit: stock, documents, prices or site levels
  async hasStockUnitFigures(id: string): Promise<boolean> {
    const withoutFigures = [
      inventoryItemUomConversions,
      inventoryItemSites,
      inventoryItemLocations,
      inventoryItemSourcingRules,
    ];
    const siteLevels = this.db
      .select({ one: sql`1` })
      .from(inventoryItemSites)
      .where(
        and(
          eq(inventoryItemSites.inventoryItemId, id),
          or(
            isNotNull(inventoryItemSites.safetyStock),
            isNotNull(inventoryItemSites.reorderPoint),
            isNotNull(inventoryItemSites.maxStock),
          ),
        ),
      );
    const [row] = await this.db
      .select({ held: sql<boolean>`${rowIsReferenced(inventoryItems, id, withoutFigures)} or ${exists(siteLevels)}` })
      .from(inventoryItems)
      .where(eq(inventoryItems.id, id));
    return row?.held ?? false;
  }

  // Counts non-cascading references for a specific inventory item
  async countReferences(id: string): Promise<{
    stockAdjustments: number;
    purchaseOrderItems: number;
    packagingTypeItems: number;
  }> {
    const [row] = await this.db
      .select({
        stockAdjustments: this.db.$count(stockAdjustments, eq(stockAdjustments.inventoryItemId, id)),
        purchaseOrderItems: this.db.$count(purchaseOrderItems, eq(purchaseOrderItems.inventoryItemId, id)),
        packagingTypeItems: this.db.$count(packagingTypeItems, eq(packagingTypeItems.inventoryItemId, id)),
      })
      .from(inventoryItems)
      .where(eq(inventoryItems.id, id));
    return row ?? { stockAdjustments: 0, purchaseOrderItems: 0, packagingTypeItems: 0 };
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
      .where(and(eq(inventoryItemUomConversions.inventoryItemId, id), inexactConversion(primaryUom.decimals)));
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

  // The primary unit and the tracking every inventory item picker may return
  private unitFields() {
    return { uomSymbol: uom.symbol, decimals: uom.decimals, tracking: inventoryItems.tracking };
  }

  // excludeOnSupplierId leaves out the items the supplier has in every unit they allow, notAtSiteId those the site
  // carries, notOnOrderId those already on the order, quotableOnQuotationId keeps those the quotation can take another
  // line for
  private itemConditions(filters: InventoryItemSelectFilters): SQL[] {
    const conditions: SQL[] = [];
    if (filters.quotableOnQuotationId) conditions.push(itemQuotable(filters.quotableOnQuotationId));
    if (filters.types?.length) conditions.push(inArray(inventoryItems.type, filters.types));
    if (filters.atSiteId) conditions.push(carriedAtSitesSql([filters.atSiteId]));
    if (filters.notOnOrderId) {
      const onOrder = this.db
        .select({ id: orderItemComponents.id })
        .from(orderItemComponents)
        .innerJoin(orderItems, eq(orderItems.id, orderItemComponents.orderItemId))
        .where(
          and(eq(orderItems.orderId, filters.notOnOrderId), eq(orderItemComponents.inventoryItemId, inventoryItems.id)),
        );
      conditions.push(notExists(onOrder));
    }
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
      const allowedUoms = itemUnits().as('allowed_uoms');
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
      stockValueMinor: siteItemStockValue,
      stockValue: computedAdditional<CurrencyAmountDto>({ needs: ['stockValueMinor'] }),
      locations: siteItemStock.locations,
      inTransit: sql<number>`${siteItemStock.inTransit}`.mapWith(Number),
      onPoPrimaryQty: itemSiteOnOrder.onPo,
      requestedPrimaryQty: itemSiteOnOrder.requested,
      committedPrimaryQty: itemSiteOnOrder.committed,
      displayUnitRatios: displayUnitRatios(),
      display: computedAdditional<object>({
        needs: [
          'displayUnitRatios',
          'onHand',
          'safetyStock',
          'reorderPoint',
          'maxStock',
          'locations',
          'inTransit',
          'onPoPrimaryQty',
          'requestedPrimaryQty',
          'committedPrimaryQty',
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
