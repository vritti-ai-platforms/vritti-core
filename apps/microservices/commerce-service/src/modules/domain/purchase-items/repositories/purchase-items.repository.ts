import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService, type RepositoryJoin } from '@vritti/api-sdk/database';
import { and, asc, count, eq, getColumns, inArray, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { QueryBuilder } from '@vritti/api-sdk/drizzle-pg-core';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import {
  allocationCoveredQty,
  allocationPurchaseWay,
  allocationRowProgress,
  allocationScheduled,
  callerWritesGroupSql,
  categories,
  type DisplayUnitRatios,
  displayUnitRatios,
  inventoryItemSites,
  inventoryItems,
  itemExpectedDelivery,
  itemOnHandAtSite,
  itemStockAtSite,
  itemStockValueAtSite,
  type NewPurchaseItem,
  PurchaseApprovalStatusValues,
  type PurchaseItem,
  type PurchaseItemDocumentType,
  type PurchaseItemSupplierProgress,
  PurchaseStatusValues,
  type PurchaseWay,
  parties,
  preferredSupplierIdAt,
  purchaseItemAllocations,
  purchaseItemDocuments,
  purchaseItemOrderDay,
  purchaseItemProgress,
  purchaseItems,
  purchaseStillRequesting,
  purchases,
  purchasingGroups,
  type ReplenishmentMethod,
  type SiteItemStatus,
  SiteItemStatusValues,
  type SiteStockLocation,
  type StockStatus,
  siteOnOrder,
  siteOnOrderByItem,
  siteOnOrderJoin,
  siteRequiresSourcingRules,
  stillRequestedQty,
  stockStatusSql,
  supplierQuotationItems,
  supplierQuotations,
  suppliers,
  taxClasses,
  uom,
} from '@/db/schema';

// The stock of an item list row's item at the purchase item's site; its on hand is a lateral join, read once per row
// however often the status reads it
const listStock = itemStockAtSite(inventoryItems.id, purchaseItems.siteId);
const listOnHand = itemOnHandAtSite(inventoryItems.id, purchaseItems.siteId);

export type PurchaseItemRow = PurchaseItem & {
  inventoryItemName: string;
  inventoryItemCode: string;
  purchasingGroupName: string;
  primaryUomId: string;
  primaryUomSymbol: string;
  allocatedPrimaryQty: string;
  // What its released allocations cover; it counts as released (releasedAt set) once they cover it all and none is left
  // to release
  releasedPrimaryQty: number;
  releasedAt: Date | null;
  releasedBy: string | null;
  isCallersGroup: boolean;
};

export type PurchaseItemTableRow = PurchaseItem & {
  inventoryItemName: string;
  inventoryItemCode: string;
  categoryName: string;
  releasedPrimaryQty: number;
  releasedAt: Date | null;
  releasedBy: string | null;
  primaryUomSymbol: string;
  allocatedPrimaryQty: number;
  orderedPrimaryQty: number;
  inTransitPrimaryQty: number;
  receivedPrimaryQty: number;
  invoicedPrimaryQty: number;
  quotingSupplierCount: number;
  suppliers: PurchaseItemSupplierProgress[];
  purchasingBlockedReason: string | null;
  sourcingRulesRequired: boolean;
  preferredSupplierId: string | null;
  // The earliest delivery its live purchase orders expect; null while none is on one
  expectedDeliveryDate: string | null;
  displayUnitRatios: DisplayUnitRatios;
  isCallersGroup: boolean;
};

export type PurchaseItemViewRow = PurchaseItemRow & {
  categoryName: string;
  taxClassName: string;
  primaryUomDecimals: number;
  purchasingBlockedReason: string | null;
  sourcingRulesRequired: boolean;
  preferredSupplierId: string | null;
  // The earliest delivery its live purchase orders expect; null while none is on one
  expectedDeliveryDate: string | null;
  receivedPrimaryQty: number;
  displayUnitRatios: DisplayUnitRatios;
};

export type PurchaseItemOrderedRow = {
  id: string;
  primaryQty: number;
  orderedPrimaryQty: number;
  hasAllocations: boolean;
};

export type PurchaseItemCountsRow = { allocationCount: number; quoteCount: number; documentCount: number };

export type PurchaseItemProgressRow = {
  primaryQty: number;
  allocatedPrimaryQty: number;
  orderedPrimaryQty: number;
  inTransitPrimaryQty: number;
  receivedPrimaryQty: number;
  invoicedPrimaryQty: number;
  suppliers: PurchaseItemSupplierProgress[];
  displayUnitRatios: DisplayUnitRatios;
};

export type PurchaseItemDocumentRow = {
  lineId: string;
  type: PurchaseItemDocumentType;
  documentId: string;
  documentNumber: string;
  status: string;
  date: string;
  supplierId: string;
  supplierName: string;
  primaryQty: number;
};

export type PurchaseItemListRow = {
  purchaseItemId: string;
  allocationId: string | null;
  purchaseId: string;
  purchaseNumber: string;
  siteId: string;
  purchasingGroupId: string;
  isCallersGroup: boolean;
  neededBy: string | null;
  defaultOrderDate: string | null;
  orderDate: string | null;
  releasedAt: Date | null;
  receivingClosed: boolean;
  itemPrimaryQty: number;
  itemAllocatedPrimaryQty: number;
  inventoryItemId: string;
  inventoryItemName: string;
  inventoryItemCode: string;
  categoryName: string;
  primaryUomSymbol: string;
  supplierId: string | null;
  supplierName: string | null;
  purchaseWay: PurchaseWay | null;
  currencyCode: string | null;
  allocatedPrimaryQty: number | null;
  scheduledPrimaryQty: number;
  draftedPrimaryQty: number;
  awaitingApprovalPrimaryQty: number;
  orderedPrimaryQty: number;
  inTransitPrimaryQty: number;
  receivedPrimaryQty: number;
  invoicedPrimaryQty: number;
  poNumbers: string[];
  displayUnitRatios: DisplayUnitRatios;
  siteItemStatus: SiteItemStatus | null;
  replenishment: ReplenishmentMethod | null;
  reorderPoint: number | null;
  safetyStock: number | null;
  maxStock: number | null;
  onHand: number;
  stockValue: bigint;
  stockStatus: StockStatus | null;
  locations: SiteStockLocation[];
  inTransit: number;
  onPoPrimaryQty: number;
  requestedPrimaryQty: number;
  committedPrimaryQty: number;
};

export interface QuotingScope {
  today: string;
}

export type SiteItemGroupRow = { inventoryItemId: string; purchasingGroupId: string };

@Injectable()
export class PurchaseItemsDomainRepository extends PrimaryBaseRepository<typeof purchaseItems> {
  constructor(database: PrimaryDatabaseService) {
    super(database, purchaseItems);
  }

  // Returns the items of a purchase with item names, primary units and allocated quantities, by item name
  findByPurchaseId(purchaseId: string): Promise<PurchaseItemRow[]> {
    return this.findAllWithSelect<PurchaseItemRow>({
      select: this.selection(),
      joins: this.joins(),
      where: eq(purchaseItems.purchaseId, purchaseId),
      orderBy: [asc(inventoryItems.name)],
    });
  }

  // Loads a purchase item of the given purchase with its item name, primary unit and allocated quantity
  findDetailOnPurchase(purchaseId: string, itemId: string): Promise<PurchaseItemRow | undefined> {
    return this.findById<PurchaseItemRow>(itemId, {
      select: this.selection(),
      joins: this.joins(),
      where: eq(purchaseItems.purchaseId, purchaseId),
    });
  }

  // Loads the given items of a purchase, leaving out any that are not on it
  findDetailsOnPurchase(purchaseId: string, itemIds: string[]): Promise<PurchaseItemRow[]> {
    if (itemIds.length === 0) return Promise.resolve([]);
    return this.findAllWithSelect<PurchaseItemRow>({
      select: this.selection(),
      joins: this.joins(),
      where: and(eq(purchaseItems.purchaseId, purchaseId), inArray(purchaseItems.id, itemIds)),
    });
  }

  // Sets each given item's requested quantity in one statement
  async updateQuantities(rows: { id: string; primaryQty: number }[]): Promise<void> {
    if (rows.length === 0) return;
    const quantityOfItem = sql.join(
      rows.map((row) => sql`when ${eq(purchaseItems.id, row.id)} then ${row.primaryQty}::numeric`),
      sql` `,
    );
    await this.db
      .update(purchaseItems)
      .set({ primaryQty: sql`case ${quantityOfItem} end` })
      .where(
        inArray(
          purchaseItems.id,
          rows.map((row) => row.id),
        ),
      );
  }

  // Sets or clears the default order date of the given items of a purchase in one statement
  async setDefaultOrderDate(purchaseId: string, itemIds: string[], defaultOrderDate: string | null): Promise<void> {
    if (itemIds.length === 0) return;
    await this.updateMany(and(eq(purchaseItems.purchaseId, purchaseId), inArray(purchaseItems.id, itemIds)) as SQL, {
      defaultOrderDate,
    });
  }

  // Sets or clears the needed-by date of the given items of a purchase in one statement
  async setNeededBy(purchaseId: string, itemIds: string[], neededBy: string | null): Promise<void> {
    if (itemIds.length === 0) return;
    await this.updateMany(and(eq(purchaseItems.purchaseId, purchaseId), inArray(purchaseItems.id, itemIds)) as SQL, {
      neededBy,
    });
  }

  // Loads the given items of a purchase and locks their rows until the surrounding transaction ends, so their release
  // and default order date hold while their allocations follow it
  lockOnPurchase(purchaseId: string, itemIds: string[]): Promise<PurchaseItem[]> {
    if (itemIds.length === 0) return Promise.resolve([]);
    return this.db
      .select()
      .from(purchaseItems)
      .where(and(eq(purchaseItems.purchaseId, purchaseId), inArray(purchaseItems.id, itemIds)))
      .for('update');
  }

  // Returns each item of a purchase with what its allocations' schedule lines on POs not cancelled hold, and whether any
  // of its allocations is still on a schedule line, so a closing purchase can lower it to what is ordered
  findOrderedQuantities(purchaseId: string): Promise<PurchaseItemOrderedRow[]> {
    const scheduled = this.db
      .select({ total: sql`coalesce(sum(${allocationScheduled(purchaseItemAllocations.id)}), 0)` })
      .from(purchaseItemAllocations)
      .where(eq(purchaseItemAllocations.purchaseItemId, purchaseItems.id));
    return this.findAllWithSelect<PurchaseItemOrderedRow>({
      select: {
        id: purchaseItems.id,
        primaryQty: purchaseItems.primaryQty,
        orderedPrimaryQty: sql<number>`(${scheduled})`.mapWith(Number),
        hasAllocations: sql<boolean>`exists (${this.db
          .select({ one: sql`1` })
          .from(purchaseItemAllocations)
          .where(eq(purchaseItemAllocations.purchaseItemId, purchaseItems.id))})`,
      },
      where: eq(purchaseItems.purchaseId, purchaseId),
    });
  }

  // Deletes the given items in one statement
  async deleteByIds(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    await this.deleteMany(inArray(purchaseItems.id, ids));
  }

  // Loads the item line of an inventory item for a site on a purchase
  findForInventoryItem(purchaseId: string, siteId: string, inventoryItemId: string): Promise<PurchaseItem | undefined> {
    return this.findOne({ purchaseId, siteId, inventoryItemId });
  }

  // Returns which of the items the purchase already holds for the site
  async findOnPurchaseItemIds(purchaseId: string, siteId: string, inventoryItemIds: string[]): Promise<string[]> {
    if (inventoryItemIds.length === 0) return [];
    const rows = await this.db
      .select({ inventoryItemId: purchaseItems.inventoryItemId })
      .from(purchaseItems)
      .where(
        and(
          eq(purchaseItems.purchaseId, purchaseId),
          eq(purchaseItems.siteId, siteId),
          inArray(purchaseItems.inventoryItemId, inventoryItemIds),
        ),
      );
    return rows.map((row) => row.inventoryItemId);
  }

  // Returns the purchasing group each of the items has at the site, an item the site does not carry left out
  findSiteItemGroups(siteId: string, inventoryItemIds: string[]): Promise<SiteItemGroupRow[]> {
    if (inventoryItemIds.length === 0) return Promise.resolve([]);
    return this.db
      .select({
        inventoryItemId: inventoryItemSites.inventoryItemId,
        purchasingGroupId: inventoryItemSites.purchasingGroupId,
      })
      .from(inventoryItemSites)
      .where(and(eq(inventoryItemSites.siteId, siteId), inArray(inventoryItemSites.inventoryItemId, inventoryItemIds)));
  }

  // Deletes the given items of a purchase in one statement
  deleteManyOnPurchase(purchaseId: string, itemIds: string[]): Promise<{ count: number }> {
    return this.deleteMany(and(eq(purchaseItems.purchaseId, purchaseId), inArray(purchaseItems.id, itemIds)) as SQL);
  }

  // Inserts many purchase items in one statement; returns the rows written
  createMany(rows: NewPurchaseItem[]): Promise<PurchaseItem[]> {
    return this.db.insert(purchaseItems).values(rows).returning();
  }

  // Returns one page of a purchase's items with how far each has got, its category, the suppliers it is allocated to and
  // why its site has blocked buying it, filtered and ordered by already-built clauses
  findForTable(
    purchaseId: string,
    scope: QuotingScope,
    options: { where?: SQL; orderBy: SQL[]; limit: number; offset: number },
  ): Promise<{ result: PurchaseItemTableRow[]; count: number }> {
    return this.findAllAndCount<PurchaseItemTableRow>({
      select: {
        ...getColumns(purchaseItems),
        releasedPrimaryQty: purchaseItemProgress.released(),
        releasedAt: purchaseItemProgress.releasedAt(),
        releasedBy: purchaseItemProgress.releasedBy(),
        inventoryItemName: inventoryItems.name,
        inventoryItemCode: inventoryItems.sku,
        categoryName: categories.name,
        primaryUomSymbol: uom.symbol,
        allocatedPrimaryQty: purchaseItemProgress.allocated(),
        orderedPrimaryQty: purchaseItemProgress.ordered(),
        inTransitPrimaryQty: purchaseItemProgress.inTransit(),
        receivedPrimaryQty: purchaseItemProgress.received(),
        invoicedPrimaryQty: purchaseItemProgress.invoiced(),
        quotingSupplierCount: purchaseItemProgress.quotingSuppliers(scope.today),
        suppliers: purchaseItemProgress.bySupplier(),
        purchasingBlockedReason: sql<
          string | null
        >`case when ${inventoryItemSites.status} = ${SiteItemStatusValues.BLOCKED} then ${inventoryItemSites.blockedReason} end`,
        sourcingRulesRequired: this.sourcingRulesRequired(),
        preferredSupplierId: this.preferredSupplierId(),
        expectedDeliveryDate: itemExpectedDelivery(purchaseItems.id),
        displayUnitRatios: displayUnitRatios(),
        isCallersGroup: callerWritesGroupSql(purchaseItems.purchasingGroupId),
      },
      joins: [
        ...this.joins(),
        { table: categories, on: eq(categories.id, inventoryItems.categoryId), type: 'inner' },
        this.siteItemJoin(),
      ],
      where: and(eq(purchaseItems.purchaseId, purchaseId), options.where),
      orderBy: options.orderBy,
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Returns one page of the item list: every allocation of the items on approved Open purchases the request reaches, an item
  // without one as a row of its own, each with its purchase, site, supplier and how the supplier
  // is bought from, how far it has got and the item's stock at that site, filtered and ordered
  // by already-built clauses over those joins and allocationRowProgress
  findForItemList(options: {
    where?: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: PurchaseItemListRow[]; count: number }> {
    const amount = (column: SQL.Aliased<number>) => sql<number>`${column}`.mapWith(Number);
    return this.findAllAndCount<PurchaseItemListRow>({
      select: {
        purchaseItemId: purchaseItems.id,
        allocationId: purchaseItemAllocations.id,
        purchaseId: purchases.id,
        purchaseNumber: purchases.purchaseNumber,
        siteId: purchaseItems.siteId,
        purchasingGroupId: purchaseItems.purchasingGroupId,
        isCallersGroup: callerWritesGroupSql(purchaseItems.purchasingGroupId),
        neededBy: purchaseItems.neededBy,
        defaultOrderDate: purchaseItems.defaultOrderDate,
        orderDate: purchaseItemAllocations.orderDate,
        releasedAt: purchaseItemAllocations.releasedAt,
        receivingClosed: sql<boolean>`${purchases.receivingClosedAt} is not null`,
        itemPrimaryQty: purchaseItems.primaryQty,
        itemAllocatedPrimaryQty: purchaseItemProgress.allocated(),
        inventoryItemId: inventoryItems.id,
        inventoryItemName: inventoryItems.name,
        inventoryItemCode: inventoryItems.sku,
        categoryName: categories.name,
        primaryUomSymbol: uom.symbol,
        supplierId: purchaseItemAllocations.supplierId,
        supplierName: parties.displayName,
        purchaseWay: allocationPurchaseWay,
        currencyCode: purchaseItemAllocations.currencyCode,
        allocatedPrimaryQty: purchaseItemAllocations.primaryUomQty,
        scheduledPrimaryQty: amount(allocationRowProgress.scheduled),
        draftedPrimaryQty: amount(allocationRowProgress.drafted),
        awaitingApprovalPrimaryQty: amount(allocationRowProgress.awaitingApproval),
        orderedPrimaryQty: amount(allocationRowProgress.ordered),
        inTransitPrimaryQty: amount(allocationRowProgress.inTransit),
        receivedPrimaryQty: amount(allocationRowProgress.received),
        invoicedPrimaryQty: amount(allocationRowProgress.invoiced),
        poNumbers: sql<string[]>`${allocationRowProgress.poNumbers}`,
        displayUnitRatios: displayUnitRatios(),
        siteItemStatus: inventoryItemSites.status,
        replenishment: inventoryItemSites.replenishment,
        reorderPoint: inventoryItemSites.reorderPoint,
        safetyStock: inventoryItemSites.safetyStock,
        maxStock: inventoryItemSites.maxStock,
        onHand: sql<number>`${listOnHand.onHand}`.mapWith(Number),
        stockValue: sql<bigint>`${itemStockValueAtSite(inventoryItems.id, purchaseItems.siteId)}`.mapWith(BigInt),
        stockStatus: stockStatusSql(sql`${listOnHand.onHand}`),
        locations: listStock.locations,
        inTransit: sql<number>`${listStock.inTransit}`.mapWith(Number),
        onPoPrimaryQty: siteOnOrder.onPo,
        requestedPrimaryQty: siteOnOrder.requested,
        committedPrimaryQty: siteOnOrder.committed,
      },
      joins: [
        { table: purchases, on: eq(purchases.id, purchaseItems.purchaseId), type: 'inner' },
        ...this.joins(),
        { table: categories, on: eq(categories.id, inventoryItems.categoryId), type: 'inner' },
        { table: listOnHand, on: undefined, lateral: true, type: 'inner' },
        { table: purchaseItemAllocations, on: eq(purchaseItemAllocations.purchaseItemId, purchaseItems.id) },
        { table: suppliers, on: eq(suppliers.id, purchaseItemAllocations.supplierId) },
        { table: parties, on: eq(parties.id, suppliers.partyId) },
        this.siteItemJoin(),
        { table: allocationRowProgress, on: undefined, lateral: true },
        { table: siteOnOrderByItem, on: siteOnOrderJoin(inventoryItems.id, purchaseItems.siteId) },
      ],
      where: and(
        inArray(purchases.status, [PurchaseStatusValues.OPEN, PurchaseStatusValues.CLOSED]),
        eq(purchases.approvalStatus, PurchaseApprovalStatusValues.APPROVED),
        options.where,
      ),
      orderBy: options.orderBy,
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Returns the sites a purchase's items, the given items or the given allocations' items are for
  async findSiteIds(of: {
    purchaseId?: string;
    purchaseItemIds?: string[];
    allocationIds?: string[];
  }): Promise<string[]> {
    const conditions = [
      of.purchaseId ? eq(purchaseItems.purchaseId, of.purchaseId) : undefined,
      of.purchaseItemIds ? inArray(purchaseItems.id, of.purchaseItemIds) : undefined,
      of.allocationIds
        ? inArray(
            purchaseItems.id,
            this.db
              .select({ id: purchaseItemAllocations.purchaseItemId })
              .from(purchaseItemAllocations)
              .where(inArray(purchaseItemAllocations.id, of.allocationIds)),
          )
        : undefined,
    ];
    const rows = await this.db
      .selectDistinct({ siteId: purchaseItems.siteId })
      .from(purchaseItems)
      .where(and(...conditions));
    return rows.map((row) => row.siteId);
  }

  // Loads the given purchase items wherever they are, throwing when the request cannot reach any of them
  async findByIdsOrThrow(itemIds: string[]): Promise<PurchaseItemRow[]> {
    const ids = [...new Set(itemIds)];
    const items = await this.findAllWithSelect<PurchaseItemRow>({
      select: this.selection(),
      joins: this.joins(),
      where: inArray(purchaseItems.id, ids),
    });
    if (items.length < ids.length) throw new NotFoundException('Purchase item not found.');
    return items;
  }

  // Counts a purchase's items matching each of the given conditions, and all of them
  async countMatching<TKey extends string>(
    purchaseId: string,
    conditions: Record<TKey, SQL>,
  ): Promise<Record<TKey | 'ALL', number>> {
    const [row] = await this.db
      .select({
        ALL: count(),
        ...Object.fromEntries(
          Object.entries<SQL>(conditions).map(([key, condition]) => [
            key,
            sql<number>`count(*) filter (where ${condition})`.mapWith(Number),
          ]),
        ),
      })
      .from(purchaseItems)
      .where(eq(purchaseItems.purchaseId, purchaseId));
    return row as Record<TKey | 'ALL', number>;
  }

  // Returns the inventory items of a purchase whose allocations do not yet cover what it requests
  findUnallocatedItems(purchaseId: string): Promise<{ id: string; inventoryItemId: string }[]> {
    return this.findAllWithSelect<{ id: string; inventoryItemId: string }>({
      select: { id: purchaseItems.id, inventoryItemId: purchaseItems.inventoryItemId },
      where: and(
        eq(purchaseItems.purchaseId, purchaseId),
        sql`${purchaseItems.primaryQty} > (${this.allocatedTotal()})`,
      ),
    });
  }

  // Loads a purchase item of the given purchase as its own page shows it, with its site's block on buying the item,
  // throwing when it is not on it
  async findViewOnPurchaseOrThrow(purchaseId: string, itemId: string): Promise<PurchaseItemViewRow> {
    const item = await this.findById<PurchaseItemViewRow>(itemId, {
      select: {
        ...this.selection(),
        categoryName: categories.name,
        taxClassName: taxClasses.name,
        primaryUomDecimals: uom.decimals,
        purchasingBlockedReason: sql<
          string | null
        >`case when ${inventoryItemSites.status} = ${SiteItemStatusValues.BLOCKED} then ${inventoryItemSites.blockedReason} end`,
        sourcingRulesRequired: this.sourcingRulesRequired(),
        preferredSupplierId: this.preferredSupplierId(),
        expectedDeliveryDate: itemExpectedDelivery(purchaseItems.id),
        receivedPrimaryQty: purchaseItemProgress.received(),
        displayUnitRatios: displayUnitRatios(),
      },
      joins: [
        ...this.joins(),
        { table: categories, on: eq(categories.id, inventoryItems.categoryId), type: 'inner' },
        { table: taxClasses, on: eq(taxClasses.id, inventoryItems.taxClassId), type: 'inner' },
        this.siteItemJoin(),
      ],
      where: eq(purchaseItems.purchaseId, purchaseId),
    });
    if (!item) throw new NotFoundException('Purchase item not found.');
    return item;
  }

  // Counts what a purchase item's page lists: its allocations, the quotation lines quoting it and its document lines
  async findCountsOrThrow(purchaseId: string, itemId: string): Promise<PurchaseItemCountsRow> {
    const documentCount = new QueryBuilder()
      .select({ total: count() })
      .from(purchaseItemDocuments)
      .where(eq(purchaseItemDocuments.purchaseItemId, purchaseItems.id));
    const quoteCount = new QueryBuilder()
      .select({ total: count() })
      .from(supplierQuotationItems)
      .innerJoin(supplierQuotations, eq(supplierQuotations.id, supplierQuotationItems.quotationId))
      .where(
        and(
          eq(supplierQuotations.purchaseId, purchaseItems.purchaseId),
          eq(supplierQuotationItems.inventoryItemId, purchaseItems.inventoryItemId),
        ),
      );
    const counts = await this.findById<PurchaseItemCountsRow>(itemId, {
      select: {
        allocationCount: this.db.$count(
          purchaseItemAllocations,
          eq(purchaseItemAllocations.purchaseItemId, purchaseItems.id),
        ),
        quoteCount: sql<number>`(${quoteCount})`.mapWith(Number),
        documentCount: sql<number>`(${documentCount})`.mapWith(Number),
      },
      where: eq(purchaseItems.purchaseId, purchaseId),
    });
    if (!counts) throw new NotFoundException('Purchase item not found.');
    return counts;
  }

  // Returns how far a purchase item has got in primary units, in all and per supplier
  async findProgressOrThrow(purchaseId: string, itemId: string): Promise<PurchaseItemProgressRow> {
    const progress = await this.findById<PurchaseItemProgressRow>(itemId, {
      select: {
        primaryQty: purchaseItems.primaryQty,
        allocatedPrimaryQty: purchaseItemProgress.allocated(),
        orderedPrimaryQty: purchaseItemProgress.ordered(),
        inTransitPrimaryQty: purchaseItemProgress.inTransit(),
        receivedPrimaryQty: purchaseItemProgress.received(),
        invoicedPrimaryQty: purchaseItemProgress.invoiced(),
        suppliers: purchaseItemProgress.bySupplier(),
        displayUnitRatios: displayUnitRatios(),
      },
      joins: [{ table: inventoryItems, on: eq(inventoryItems.id, purchaseItems.inventoryItemId), type: 'inner' }],
      where: eq(purchaseItems.purchaseId, purchaseId),
    });
    if (!progress) throw new NotFoundException('Purchase item not found.');
    return progress;
  }

  // Returns what a purchase item still has requested at its site — its quantity not yet on a PO, while the
  // purchase is Open and receiving, else 0 — the part of the site's requested quantity that is this purchase's
  async findStillRequestedPrimaryQty(purchaseId: string, itemId: string): Promise<number> {
    const [row] = await this.db
      .select({
        requested: sql<number>`case when ${purchaseStillRequesting} then ${stillRequestedQty} else 0 end`.mapWith(
          Number,
        ),
      })
      .from(purchaseItems)
      .innerJoin(purchases, eq(purchases.id, purchaseItems.purchaseId))
      .where(and(eq(purchaseItems.id, itemId), eq(purchaseItems.purchaseId, purchaseId)));
    return row?.requested ?? 0;
  }

  // Returns how the item of a purchase item turns its primary unit into its display unit, throwing when the purchase item
  // is not on the purchase
  async findDisplayUnitRatiosOrThrow(purchaseId: string, itemId: string): Promise<DisplayUnitRatios> {
    const row = await this.findById<{ displayUnitRatios: DisplayUnitRatios }>(itemId, {
      select: { displayUnitRatios: displayUnitRatios() },
      joins: [{ table: inventoryItems, on: eq(inventoryItems.id, purchaseItems.inventoryItemId), type: 'inner' }],
      where: eq(purchaseItems.purchaseId, purchaseId),
    });
    if (!row) throw new NotFoundException('Purchase item not found.');
    return row.displayUnitRatios;
  }

  // Returns one page of the document lines that move a purchase item, with each supplier's name, filtered and ordered by
  // already-built clauses over the documents' columns
  async findDocumentsForTable(
    itemId: string,
    options: { where?: SQL; orderBy: SQL[]; limit: number; offset: number },
  ): Promise<{ result: PurchaseItemDocumentRow[]; count: number }> {
    const where = and(eq(purchaseItemDocuments.purchaseItemId, itemId), options.where);
    const result = await this.db
      .select({
        lineId: purchaseItemDocuments.lineId,
        type: purchaseItemDocuments.type,
        documentId: purchaseItemDocuments.documentId,
        documentNumber: purchaseItemDocuments.documentNumber,
        status: purchaseItemDocuments.status,
        date: purchaseItemDocuments.date,
        supplierId: purchaseItemDocuments.supplierId,
        supplierName: parties.displayName,
        primaryQty: sql<number>`${purchaseItemDocuments.primaryQty}`.mapWith(Number),
      })
      .from(purchaseItemDocuments)
      .innerJoin(suppliers, eq(suppliers.id, purchaseItemDocuments.supplierId))
      .innerJoin(parties, eq(parties.id, suppliers.partyId))
      .where(where)
      .orderBy(...options.orderBy)
      .limit(options.limit)
      .offset(options.offset);
    const [total] = await this.db.select({ total: count() }).from(purchaseItemDocuments).where(where);
    return { result, count: total.total };
  }

  // Loads a purchase item of the given purchase, throwing when it is not on it
  async findOnPurchaseOrThrow(purchaseId: string, itemId: string): Promise<PurchaseItemRow> {
    const item = await this.findDetailOnPurchase(purchaseId, itemId);
    if (!item) throw new NotFoundException('Purchase item not found.');
    return item;
  }

  // Loads the given items of a purchase, throwing when any is not on it
  async findManyOnPurchaseOrThrow(purchaseId: string, itemIds: string[]): Promise<PurchaseItemRow[]> {
    const ids = [...new Set(itemIds)];
    const items = await this.findDetailsOnPurchase(purchaseId, ids);
    if (items.length < ids.length) throw new NotFoundException('Purchase item not found.');
    return items;
  }

  // Sums what the outer purchase item's allocations cover, free goods included, in primary units
  private allocatedTotal() {
    return this.db
      .select({ total: sql`coalesce(sum(${allocationCoveredQty}), 0)` })
      .from(purchaseItemAllocations)
      .where(eq(purchaseItemAllocations.purchaseItemId, purchaseItems.id));
  }

  // Selects a purchase item with its item name and code, its primary unit, its purchasing group's name, the sum of its allocated primary quantities
  // and whether its purchasing group is one the caller acts for
  private selection() {
    return {
      ...getColumns(purchaseItems),
      inventoryItemName: inventoryItems.name,
      inventoryItemCode: inventoryItems.sku,
      primaryUomId: inventoryItems.uomId,
      primaryUomSymbol: uom.symbol,
      purchasingGroupName: purchasingGroups.name,
      allocatedPrimaryQty: sql<string>`(${this.allocatedTotal()})`,
      releasedPrimaryQty: purchaseItemProgress.released(),
      releasedAt: purchaseItemProgress.releasedAt(),
      releasedBy: purchaseItemProgress.releasedBy(),
      isCallersGroup: callerWritesGroupSql(purchaseItems.purchasingGroupId),
    };
  }

  // Joins the inventory item, its primary unit and the purchasing group buying it
  private joins(): RepositoryJoin[] {
    return [
      { table: inventoryItems, on: eq(inventoryItems.id, purchaseItems.inventoryItemId), type: 'inner' },
      { table: uom, on: eq(uom.id, inventoryItems.uomId), type: 'inner' },
      { table: purchasingGroups, on: eq(purchasingGroups.id, purchaseItems.purchasingGroupId), type: 'inner' },
    ];
  }

  // Joins the purchase item's item at its site
  private siteItemJoin(): RepositoryJoin {
    return {
      table: inventoryItemSites,
      on: and(
        eq(inventoryItemSites.inventoryItemId, purchaseItems.inventoryItemId),
        eq(inventoryItemSites.siteId, purchaseItems.siteId),
      ) as SQL,
    };
  }

  // The supplier the item is preferred from at its site on its default order date, else its needed-by date, else today
  private preferredSupplierId(): SQL<string | null> {
    return preferredSupplierIdAt(purchaseItems.inventoryItemId, purchaseItems.siteId, purchaseItemOrderDay());
  }

  // Whether the item's site's rules tie buying it to the supplier's items: the site's own rule, or its flag on the item
  // (the site item is joined)
  private sourcingRulesRequired(): SQL<boolean> {
    return sql<boolean>`(coalesce(${inventoryItemSites.sourcingRulesRequired}, false) or ${siteRequiresSourcingRules(purchaseItems.siteId)})`;
  }
}
