import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq, getColumns, inArray, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import {
  currentSiteId,
  type DisplayUnitRatios,
  displayUnitRatios,
  type InventoryItemSite,
  type InventoryTracking,
  inventoryItemLocations,
  inventoryItemSites,
  inventoryItems,
  itemOnOrderAtSite,
  itemStockAtSite,
  type NewInventoryItemSite,
  needsOrderingSql,
  type PurchasingGroupNames,
  purchasingGroupNamesSql,
  type SiteItemStatus,
  SiteItemStatusValues,
  type SiteStockLocation,
  type SiteStockStatusSql,
  type StockStatus,
  siteItemStockValue,
  siteItemUsageSql,
  siteOnOrder,
  siteOnOrderByItem,
  siteOnOrderJoin,
  siteRequiresSourcingRules,
  siteStockByItem,
  siteStockInTransit,
  siteStockLocations,
  siteStockOnHand,
  siteStockStatus,
  stockStatusSql,
  uom,
  usableSourcingRules,
} from '@/db/schema';

export type SiteItemCounts = { requested: number; carried: number; blocked: number };

export type ItemPurchasingAtSite = {
  inventoryItemId: string;
  name: string;
  uomSymbol: string;
  uomAllowDecimal: boolean;
  siteItemStatus: SiteItemStatus | null;
};

export type ItemToAdd = {
  inventoryItemId: string;
  uomSymbol: string;
  uomAllowDecimal: boolean;
  tracking: InventoryTracking;
  atSite: boolean;
};

export type SiteItemUsage = {
  onHand: number;
  openPurchaseNumbers: string[];
  openPurchaseOrderNumbers: string[];
  draftAdjustmentCodes: string[];
  draftReceiptNumbers: string[];
};

export type SiteItemUsageRow = SiteItemUsage & { inventoryItemId: string; name: string };

export type SiteItemStockRow = Omit<ItemSiteStockRow, 'matchesFilter'>;

// What is on order for the site item read, at its own site, for the values shown; the Status filter reads the joined
// siteOnOrderByItem
const siteItemOnOrder = itemOnOrderAtSite(inventoryItemSites.inventoryItemId, inventoryItemSites.siteId);

// A site item's stock status and whether it needs ordering, from the stock joined beside it — what the item's sites
// table's Status filter matches
export const itemSiteStock: SiteStockStatusSql = {
  status: siteStockStatus,
  needsOrdering: needsOrderingSql(siteStockOnHand, siteOnOrder),
};

export type InventoryItemSiteWithGroup = InventoryItemSite & PurchasingGroupNames;

// The name and code of the purchasing group the site item read buys through
const siteItemGroup = purchasingGroupNamesSql(inventoryItemSites.purchasingGroupId);

// What a stock read shows of the site item; its valuation price is money only the item's valuation shows, in its currency
const { valuationPrice: _valuationPrice, ...stockSiteItemColumns } = getColumns(inventoryItemSites);

export type ItemSiteStockRow = Omit<InventoryItemSiteWithGroup, 'valuationPrice'> & {
  onHand: number;
  stockValue: bigint;
  stockStatus: StockStatus;
  locations: SiteStockLocation[];
  displayUnitRatios: DisplayUnitRatios;
  inTransit: number;
  onPoPrimaryQty: number;
  requestedPrimaryQty: number;
  committedPrimaryQty: number;
  matchesFilter: boolean;
};

export type ItemSiteSourcingRow = Pick<
  InventoryItemSite,
  'id' | 'inventoryItemId' | 'siteId' | 'status' | 'sourcingRulesRequired' | 'purchasingGroupId'
> &
  PurchasingGroupNames & {
    inventoryItemName: string;
    uomSymbol: string;
    siteSourcingRulesRequired: boolean;
    sourceCount: number;
  };

@Injectable()
export class InventoryItemSitesDomainRepository extends PrimaryBaseRepository<typeof inventoryItemSites> {
  constructor(database: PrimaryDatabaseService) {
    super(database, inventoryItemSites);
  }

  // Adds many items to a site in one insert; returns the rows written
  createMany(rows: NewInventoryItemSite[]): Promise<InventoryItemSite[]> {
    return this.db.insert(inventoryItemSites).values(rows).returning();
  }

  // Stops the named site, else the request's site, buying the given items it carries and has not blocked yet, with why;
  // returns how many changed
  async blockMany(inventoryItemIds: string[], reason: string, siteId?: string): Promise<number> {
    const rows = await this.db
      .update(inventoryItemSites)
      .set({ status: SiteItemStatusValues.BLOCKED, blockedReason: reason, blockedAt: new Date() })
      .where(
        and(
          inArray(inventoryItemSites.inventoryItemId, inventoryItemIds),
          eq(inventoryItemSites.siteId, siteId ?? currentSiteId()),
          eq(inventoryItemSites.status, SiteItemStatusValues.ACTIVE),
        ),
      )
      .returning({ id: inventoryItemSites.id });
    return rows.length;
  }

  // Lets the named site, else the request's site, buy the given items again where it has blocked them; returns how many
  // changed
  async unblockMany(inventoryItemIds: string[], siteId?: string): Promise<number> {
    const rows = await this.db
      .update(inventoryItemSites)
      .set({ status: SiteItemStatusValues.ACTIVE, blockedReason: null, blockedAt: null })
      .where(
        and(
          inArray(inventoryItemSites.inventoryItemId, inventoryItemIds),
          eq(inventoryItemSites.siteId, siteId ?? currentSiteId()),
          eq(inventoryItemSites.status, SiteItemStatusValues.BLOCKED),
        ),
      )
      .returning({ id: inventoryItemSites.id });
    return rows.length;
  }

  // Sets the purchasing group on the given items the named site, else the request's site, carries; returns how many
  // changed
  async setPurchasingGroupMany(
    inventoryItemIds: string[],
    purchasingGroupId: string,
    siteId?: string,
  ): Promise<number> {
    const { count } = await this.updateMany(
      and(
        inArray(inventoryItemSites.inventoryItemId, inventoryItemIds),
        eq(inventoryItemSites.siteId, siteId ?? currentSiteId()),
      ) as SQL,
      { purchasingGroupId },
    );
    return count;
  }

  // Sets the purchasing group on the item at every site the request reaches that carries it; returns how many changed
  async setPurchasingGroupOfItem(inventoryItemId: string, purchasingGroupId: string): Promise<number> {
    const { count } = await this.updateMany(eq(inventoryItemSites.inventoryItemId, inventoryItemId), {
      purchasingGroupId,
    });
    return count;
  }

  // Returns how the named site, else the request's site, carries the item, if it does
  async findByCompositeKey(inventoryItemId: string, siteId?: string): Promise<InventoryItemSite | undefined> {
    const [siteItem] = await this.findAllWithSelect<InventoryItemSite>({
      where: and(
        eq(inventoryItemSites.inventoryItemId, inventoryItemId),
        eq(inventoryItemSites.siteId, siteId ?? currentSiteId()),
      ),
    });
    return siteItem;
  }

  // Returns how the named site, else the request's site, carries the item with its purchasing group's name, if it does
  async findWithGroup(inventoryItemId: string, siteId?: string): Promise<InventoryItemSiteWithGroup | undefined> {
    const [siteItem] = await this.findAllWithSelect<InventoryItemSiteWithGroup>({
      select: { ...getColumns(inventoryItemSites), ...siteItemGroup },
      where: and(
        eq(inventoryItemSites.inventoryItemId, inventoryItemId),
        eq(inventoryItemSites.siteId, siteId ?? currentSiteId()),
      ),
    });
    return siteItem;
  }

  // Whether the item's primary unit can be counted in fractions, which its stock levels follow
  async findUnitAllowsDecimal(inventoryItemId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ allowDecimal: uom.allowDecimal })
      .from(inventoryItems)
      .innerJoin(uom, eq(uom.id, inventoryItems.uomId))
      .where(eq(inventoryItems.id, inventoryItemId));
    return row.allowDecimal;
  }

  // Returns how an item is tracked
  async findTracking(inventoryItemId: string): Promise<InventoryTracking> {
    const [row] = await this.db
      .select({ tracking: inventoryItems.tracking })
      .from(inventoryItems)
      .where(eq(inventoryItems.id, inventoryItemId));
    return row.tracking;
  }

  // Returns every item the site carries
  async findBySite(siteId: string): Promise<InventoryItemSite[]> {
    return this.db.select().from(inventoryItemSites).where(eq(inventoryItemSites.siteId, siteId));
  }

  // Returns every site carrying the item that the caller can read
  async findByItem(inventoryItemId: string): Promise<InventoryItemSite[]> {
    return this.db.select().from(inventoryItemSites).where(eq(inventoryItemSites.inventoryItemId, inventoryItemId));
  }

  // Every site the request reaches that carries the item, with the stock held there by location, where it sits against
  // the site's levels, the ratios to the item's display unit and whether the row passes the given filter; RLS narrows the
  // rows to the request's sites
  findStockBySite(inventoryItemId: string, filter: SQL | undefined): Promise<ItemSiteStockRow[]> {
    return this.db
      .select({
        ...stockSiteItemColumns,
        ...siteItemGroup,
        onHand: sql<number>`${siteStockOnHand}`.mapWith(Number),
        stockValue: sql<bigint>`${siteItemStockValue}`.mapWith(BigInt),
        stockStatus: sql<StockStatus>`${siteStockStatus}`,
        locations: siteStockLocations,
        displayUnitRatios: displayUnitRatios(),
        inTransit: sql<number>`${siteStockInTransit}`.mapWith(Number),
        onPoPrimaryQty: siteItemOnOrder.onPo,
        requestedPrimaryQty: siteItemOnOrder.requested,
        committedPrimaryQty: siteItemOnOrder.committed,
        matchesFilter: filter ? sql<boolean>`coalesce(${filter}, false)` : sql<boolean>`true`,
      })
      .from(inventoryItemSites)
      .innerJoin(inventoryItems, eq(inventoryItems.id, inventoryItemSites.inventoryItemId))
      .leftJoin(
        siteStockByItem,
        and(
          eq(siteStockByItem.inventoryItemId, inventoryItemSites.inventoryItemId),
          eq(siteStockByItem.siteId, inventoryItemSites.siteId),
        ),
      )
      .leftJoin(siteOnOrderByItem, siteOnOrderJoin(inventoryItemSites.inventoryItemId, inventoryItemSites.siteId))
      .where(eq(inventoryItemSites.inventoryItemId, inventoryItemId));
  }

  // Returns one page of the items the request's sites carry with how each site sources them
  findSourcingForTable(options: {
    where?: SQL;
    orderBy?: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: ItemSiteSourcingRow[]; count: number }> {
    return this.findAllAndCount<ItemSiteSourcingRow>({
      select: {
        id: inventoryItemSites.id,
        inventoryItemId: inventoryItemSites.inventoryItemId,
        siteId: inventoryItemSites.siteId,
        status: inventoryItemSites.status,
        sourcingRulesRequired: inventoryItemSites.sourcingRulesRequired,
        purchasingGroupId: inventoryItemSites.purchasingGroupId,
        ...siteItemGroup,
        inventoryItemName: inventoryItems.name,
        uomSymbol: uom.symbol,
        siteSourcingRulesRequired: sql<boolean>`${siteRequiresSourcingRules(inventoryItemSites.siteId)}`,
        sourceCount: usableSourcingRules(inventoryItemSites.inventoryItemId, inventoryItemSites.siteId),
      },
      joins: [
        { table: inventoryItems, on: eq(inventoryItems.id, inventoryItemSites.inventoryItemId), type: 'inner' },
        { table: uom, on: eq(uom.id, inventoryItems.uomId), type: 'inner' },
      ],
      where: options.where,
      orderBy: options.orderBy?.length ? options.orderBy : [asc(inventoryItems.name), asc(inventoryItemSites.siteId)],
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Of the given items, how many the named site, else the request's site, carries and how many of those it has blocked
  // buying, in one query
  async countAtSite(inventoryItemIds: string[], siteId?: string): Promise<SiteItemCounts> {
    const uniqueIds = [...new Set(inventoryItemIds)];
    const [row] = await this.db
      .select({
        carried: sql<number>`count(*)`.mapWith(Number),
        blocked:
          sql<number>`count(*) filter (where ${inventoryItemSites.status} = ${SiteItemStatusValues.BLOCKED})`.mapWith(
            Number,
          ),
      })
      .from(inventoryItemSites)
      .where(
        and(
          inArray(inventoryItemSites.inventoryItemId, uniqueIds),
          eq(inventoryItemSites.siteId, siteId ?? currentSiteId()),
        ),
      );
    return { requested: uniqueIds.length, ...row };
  }

  // Returns each of the items with how the site carries it (null where it does not), its stock unit and whether that unit
  // can be split
  findPurchasingAtSite(inventoryItemIds: string[], siteId: string): Promise<ItemPurchasingAtSite[]> {
    return this.db
      .select({
        inventoryItemId: inventoryItems.id,
        name: inventoryItems.name,
        uomSymbol: uom.symbol,
        uomAllowDecimal: uom.allowDecimal,
        siteItemStatus: inventoryItemSites.status,
      })
      .from(inventoryItems)
      .innerJoin(uom, eq(uom.id, inventoryItems.uomId))
      .leftJoin(
        inventoryItemSites,
        and(eq(inventoryItemSites.inventoryItemId, inventoryItems.id), eq(inventoryItemSites.siteId, siteId)),
      )
      .where(inArray(inventoryItems.id, [...new Set(inventoryItemIds)]));
  }

  // Returns how the site carries the item and the stock it holds there by location, valued and placed against the site's
  // levels, with the ratios to the item's display unit; undefined while the site does not carry it
  async findStockAtSite(inventoryItemId: string, siteId: string): Promise<SiteItemStockRow | undefined> {
    const stock = itemStockAtSite(inventoryItemSites.inventoryItemId, inventoryItemSites.siteId);
    const [row] = await this.db
      .select({
        ...stockSiteItemColumns,
        ...siteItemGroup,
        onHand: sql<number>`${stock.onHand}`.mapWith(Number),
        stockValue: sql<bigint>`${siteItemStockValue}`.mapWith(BigInt),
        stockStatus: sql<StockStatus>`${stockStatusSql(stock.onHand)}`,
        locations: stock.locations,
        displayUnitRatios: displayUnitRatios(),
        inTransit: sql<number>`${stock.inTransit}`.mapWith(Number),
        onPoPrimaryQty: siteItemOnOrder.onPo,
        requestedPrimaryQty: siteItemOnOrder.requested,
        committedPrimaryQty: siteItemOnOrder.committed,
      })
      .from(inventoryItemSites)
      .innerJoin(inventoryItems, eq(inventoryItems.id, inventoryItemSites.inventoryItemId))
      .where(and(eq(inventoryItemSites.inventoryItemId, inventoryItemId), eq(inventoryItemSites.siteId, siteId)));
    return row;
  }

  // Returns the given items whose purchasing the named site, else the request's site, has blocked
  async findBlockedItemIds(inventoryItemIds: string[], siteId?: string): Promise<string[]> {
    const rows = await this.findAllWithSelect<{ inventoryItemId: string }>({
      select: { inventoryItemId: inventoryItemSites.inventoryItemId },
      where: and(
        inArray(inventoryItemSites.inventoryItemId, inventoryItemIds),
        eq(inventoryItemSites.siteId, siteId ?? currentSiteId()),
        eq(inventoryItemSites.status, SiteItemStatusValues.BLOCKED),
      ),
    });
    return rows.map((row) => row.inventoryItemId);
  }

  // Returns the given items that exist, each with its primary unit and whether the request's site already carries it
  findItemsToAdd(inventoryItemIds: string[]): Promise<ItemToAdd[]> {
    return this.db
      .select({
        inventoryItemId: inventoryItems.id,
        uomSymbol: uom.symbol,
        uomAllowDecimal: uom.allowDecimal,
        tracking: inventoryItems.tracking,
        atSite: sql<boolean>`${inventoryItemSites.id} is not null`,
      })
      .from(inventoryItems)
      .innerJoin(uom, eq(uom.id, inventoryItems.uomId))
      .leftJoin(
        inventoryItemSites,
        and(eq(inventoryItemSites.inventoryItemId, inventoryItems.id), eq(inventoryItemSites.siteId, currentSiteId())),
      )
      .where(inArray(inventoryItems.id, inventoryItemIds));
  }

  // Returns the given items the site carries that it buys only through its sourcing rules
  async findSourcingRulesRequiredIds(inventoryItemIds: string[], siteId: string): Promise<string[]> {
    const rows = await this.findAllWithSelect<{ inventoryItemId: string }>({
      select: { inventoryItemId: inventoryItemSites.inventoryItemId },
      where: and(
        inArray(inventoryItemSites.inventoryItemId, inventoryItemIds),
        eq(inventoryItemSites.siteId, siteId),
        eq(inventoryItemSites.sourcingRulesRequired, true),
      ),
    });
    return rows.map((row) => row.inventoryItemId);
  }

  // What still ties the item to the site: the stock it holds there, the open purchases and the POs with quantity of it
  // still to come, the draft stock adjustments and goods receipts that include it, and the transfers of it still to be
  // received there
  async findUsage({ id }: InventoryItemSite): Promise<SiteItemUsage> {
    const [row] = await this.db
      .select(siteItemUsageSql(inventoryItemSites.inventoryItemId, inventoryItemSites.siteId))
      .from(inventoryItemSites)
      .where(eq(inventoryItemSites.id, id));
    return row;
  }

  // What still holds each of the given items the named site, else the request's site, carries, with the item's name;
  // items it does not carry are left out
  findUsageOfItems(inventoryItemIds: string[], siteId?: string): Promise<SiteItemUsageRow[]> {
    return this.db
      .select({
        inventoryItemId: inventoryItemSites.inventoryItemId,
        name: inventoryItems.name,
        ...siteItemUsageSql(inventoryItemSites.inventoryItemId, inventoryItemSites.siteId),
      })
      .from(inventoryItemSites)
      .innerJoin(inventoryItems, eq(inventoryItems.id, inventoryItemSites.inventoryItemId))
      .where(
        and(
          inArray(inventoryItemSites.inventoryItemId, inventoryItemIds),
          eq(inventoryItemSites.siteId, siteId ?? currentSiteId()),
        ),
      );
  }

  // Stops the named site, else the request's site, carrying the given items, removing their location settings there with
  // them, in one transaction
  async deleteAtSite(inventoryItemIds: string[], siteId?: string): Promise<void> {
    const site = siteId ?? currentSiteId();
    await this.transaction(async () => {
      await this.db
        .delete(inventoryItemLocations)
        .where(
          and(
            eq(inventoryItemLocations.siteId, site),
            inArray(inventoryItemLocations.inventoryItemId, inventoryItemIds),
          ),
        );
      await this.db
        .delete(inventoryItemSites)
        .where(and(eq(inventoryItemSites.siteId, site), inArray(inventoryItemSites.inventoryItemId, inventoryItemIds)));
    });
  }

  // Loads how the named site, else the request's site, carries the item, or 404s when it does not
  async findAtSiteOrThrow(inventoryItemId: string, siteId?: string): Promise<InventoryItemSite> {
    const siteItem = await this.findByCompositeKey(inventoryItemId, siteId);
    if (!siteItem) throw new NotFoundException('The site does not carry this item.');
    return siteItem;
  }

  // Rejects items the named site, else the request's site, does not carry; nothing of them is bought, received or
  // stocked there until they are added to it
  async isAddedToSite(inventoryItemIds: string[], field: string, siteId?: string): Promise<void> {
    this.assertCarried(await this.countAtSite(inventoryItemIds, siteId), field);
  }

  // Rejects items the site does not carry or has blocked from purchasing, from one count; the purchase's items mark which
  // and why
  async canPurchaseAtSite(inventoryItemIds: string[], field: string, siteId?: string): Promise<void> {
    const counts = await this.countAtSite(inventoryItemIds, siteId);
    this.assertCarried(counts, field);
    if (counts.blocked === 0) return;
    throw new ConflictException({
      label: 'Purchasing Blocked',
      detail: 'This site has blocked buying an item; remove it before buying.',
      errors: [{ field, message: 'Purchasing blocked at this site' }],
    });
  }

  // Rejects the counted items unless the site carries every one of them
  private assertCarried(counts: SiteItemCounts, field: string): void {
    if (counts.carried === counts.requested) return;
    throw new BadRequestException({
      label: 'Not at Site',
      detail: 'An item must be added to this site before it is bought, received or stocked here.',
      errors: [{ field, message: 'Not carried at this site' }],
    });
  }
}
