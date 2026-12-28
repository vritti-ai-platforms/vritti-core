import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService, type RepositoryJoin } from '@vritti/api-sdk/database';
import {
  aliasedTable,
  and,
  asc,
  eq,
  getColumns,
  inArray,
  isNotNull,
  isNull,
  ne,
  notExists,
  type SQL,
  sql,
} from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import {
  allocationCoveredQty,
  allocationExpectedDelivery,
  allocationProgress,
  allocationPurchaseWay,
  allocationScheduled,
  contentUomSymbolOf,
  type InventoryTracking,
  inventoryItemSites,
  inventoryItems,
  type NewPurchaseItemAllocation,
  type Purchase,
  type PurchaseAllocationProgress,
  type PurchaseItemAllocation,
  type PurchaseStatus,
  type PurchaseWay,
  parties,
  purchaseItemAllocations,
  purchaseItems,
  purchaseOrderScheduleLines,
  purchases,
  SiteItemStatusValues,
  supplierOfferedUomIds,
  supplierQuotationItems,
  supplierQuotations,
  suppliers,
  uom,
} from '@/db/schema';

const primaryUom = aliasedTable(uom, 'primary_uom');

export type PurchaseAllocationRow = PurchaseItemAllocation & {
  contentUomSymbol: string | null;
  supplierName: string;
  supplyingSiteId: string | null;
  inventoryItemId: string;
  inventoryItemName: string;
  uomSymbol: string;
  quotationNumber: string | null;
  // The units its supplier sells its item in; null where it has set up none
  soldUomIds: string[] | null;
  receivingClosed: boolean;
  // The earliest delivery its live purchase orders expect; null while it is on none
  expectedDeliveryDate: string | null;
  progress: PurchaseAllocationProgress;
  // Why the purchase's site has blocked buying the item; null while it has not
  purchasingBlockedReason: string | null;
};

export type OrderingAllocationRow = PurchaseItemAllocation & {
  contentUomSymbol: string | null;
  supplierName: string;
  purchaseId: string;
  purchaseNumber: string;
  purchaseStatus: PurchaseStatus;
  receivingClosedAt: Date | null;
  purchasingOrganizationId: string;
  siteId: string;
  purchasingGroupId: string;
  purchaseWay: PurchaseWay | null;
  // The site an internal supplier is and that site's legal entity; null for an outside supplier
  supplyingSiteId: string | null;
  supplyingLegalEntityId: string | null;
  neededBy: string | null;
  inventoryItemId: string;
  inventoryItemName: string;
  tracking: InventoryTracking;
  uomSymbol: string;
  primaryUomSymbol: string;
  scheduledPrimaryQty: number;
  // Why the item's site has blocked buying it; null while it has not
  purchasingBlockedReason: string | null;
};

export type OrderingAllocationFilter = {
  supplierId?: string;
  siteId?: string;
  purchasingOrganizationId?: string;
  purchaseId?: string;
  allocationIds?: string[];
  released?: boolean;
};

export type AllocationPurchase = Pick<
  Purchase,
  'id' | 'purchaseNumber' | 'status' | 'approvalStatus' | 'quotationsRequired' | 'receivingClosedAt'
>;

@Injectable()
export class PurchaseItemAllocationsDomainRepository extends PrimaryBaseRepository<typeof purchaseItemAllocations> {
  constructor(database: PrimaryDatabaseService) {
    super(database, purchaseItemAllocations);
  }

  // Inserts many allocations in one statement
  async createMany(rows: NewPurchaseItemAllocation[]): Promise<PurchaseItemAllocation[]> {
    if (rows.length === 0) return [];
    return this.db.insert(purchaseItemAllocations).values(rows).returning();
  }

  // Returns every allocation of a purchase's items with its supplier, item and unit names, quotation number and progress,
  // by item name
  findByPurchaseId(purchaseId: string): Promise<PurchaseAllocationRow[]> {
    return this.findAllWithSelect<PurchaseAllocationRow>({
      select: this.selection(),
      joins: [...this.itemJoins(), ...this.termJoins()],
      where: eq(purchaseItems.purchaseId, purchaseId),
      orderBy: [asc(inventoryItems.name), asc(parties.displayName)],
    });
  }

  // Returns every allocation of the given purchase items with its supplier, item and unit names, quotation number and
  // progress
  findDetailByItemIds(purchaseItemIds: string[]): Promise<PurchaseAllocationRow[]> {
    if (purchaseItemIds.length === 0) return Promise.resolve([]);
    return this.findAllWithSelect<PurchaseAllocationRow>({
      select: this.selection(),
      joins: [...this.itemJoins(), ...this.termJoins()],
      where: inArray(purchaseItemAllocations.purchaseItemId, purchaseItemIds),
      orderBy: [asc(inventoryItems.name), asc(parties.displayName)],
    });
  }

  // Returns one page of a purchase item's allocations with their supplier and progress, filtered and ordered by
  // already-built clauses
  findForItemTable(
    purchaseId: string,
    itemId: string,
    options: { where?: SQL; orderBy: SQL[]; limit: number; offset: number },
  ): Promise<{ result: PurchaseAllocationRow[]; count: number }> {
    return this.findAllAndCount<PurchaseAllocationRow>({
      select: this.selection(),
      joins: [...this.itemJoins(), ...this.termJoins()],
      where: and(
        eq(purchaseItems.purchaseId, purchaseId),
        eq(purchaseItemAllocations.purchaseItemId, itemId),
        options.where,
      ),
      orderBy: options.orderBy,
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Loads an allocation of the given purchase's items with its supplier, item and unit names, quotation number and
  // progress
  findDetailOnPurchase(purchaseId: string, allocationId: string): Promise<PurchaseAllocationRow | undefined> {
    return this.findById<PurchaseAllocationRow>(allocationId, {
      select: this.selection(),
      joins: [...this.itemJoins(), ...this.termJoins()],
      where: eq(purchaseItems.purchaseId, purchaseId),
    });
  }

  // Loads the allocations of any of the given purchase items to any of the given suppliers
  findForItemsAndSuppliers(purchaseItemIds: string[], supplierIds: string[]): Promise<PurchaseItemAllocation[]> {
    if (purchaseItemIds.length === 0 || supplierIds.length === 0) return Promise.resolve([]);
    return this.db
      .select()
      .from(purchaseItemAllocations)
      .where(
        and(
          inArray(purchaseItemAllocations.purchaseItemId, purchaseItemIds),
          inArray(purchaseItemAllocations.supplierId, supplierIds),
        ),
      );
  }

  // Loads every allocation of the given purchase items
  findByItemIds(purchaseItemIds: string[]): Promise<PurchaseItemAllocation[]> {
    if (purchaseItemIds.length === 0) return Promise.resolve([]);
    return this.db
      .select()
      .from(purchaseItemAllocations)
      .where(inArray(purchaseItemAllocations.purchaseItemId, purchaseItemIds));
  }

  // Loads the allocation of a purchase item to a supplier
  findForItemAndSupplier(purchaseItemId: string, supplierId: string): Promise<PurchaseItemAllocation | undefined> {
    return this.findOne({ purchaseItemId, supplierId });
  }

  // Sums what a purchase item's allocations cover, free goods included, in primary units, leaving out the given one when
  // named
  async sumCoveredQtyForItem(purchaseItemId: string, excludeAllocationId?: string): Promise<string> {
    const [row] = await this.db
      .select({ total: sql<string>`sum(${allocationCoveredQty})` })
      .from(purchaseItemAllocations)
      .where(
        and(
          eq(purchaseItemAllocations.purchaseItemId, purchaseItemId),
          excludeAllocationId ? ne(purchaseItemAllocations.id, excludeAllocationId) : undefined,
        ),
      );
    return row?.total ?? '0';
  }

  // Returns allocations narrowed to a supplier, item site, purchase, ids, release and whether their supplier's
  // terms order first when given, with their purchase, the item's site and purchasing group,
  // item tracking, units, needed-by date and what their schedule lines on POs not cancelled hold, by purchase number and
  // item name
  findForOrdering(filter: OrderingAllocationFilter): Promise<OrderingAllocationRow[]> {
    return this.findAllWithSelect<OrderingAllocationRow>({
      select: {
        ...getColumns(purchaseItemAllocations),
        contentUomSymbol: contentUomSymbolOf(purchaseItemAllocations.contentUomId),
        supplierName: parties.displayName,
        purchaseId: purchases.id,
        purchaseNumber: purchases.purchaseNumber,
        purchaseStatus: purchases.status,
        receivingClosedAt: purchases.receivingClosedAt,
        purchasingOrganizationId: purchases.purchasingOrganizationId,
        siteId: purchaseItems.siteId,
        purchasingGroupId: purchaseItems.purchasingGroupId,
        purchaseWay: allocationPurchaseWay,
        supplyingSiteId: suppliers.supplyingSiteId,
        supplyingLegalEntityId: sql<
          string | null
        >`case when ${suppliers.supplyingSiteId} is null then null else ${parties.legalEntityId} end`,
        neededBy: purchaseItems.neededBy,
        inventoryItemId: inventoryItems.id,
        inventoryItemName: inventoryItems.name,
        tracking: inventoryItems.tracking,
        uomSymbol: uom.symbol,
        primaryUomSymbol: primaryUom.symbol,
        scheduledPrimaryQty: allocationScheduled(purchaseItemAllocations.id),
        purchasingBlockedReason: this.purchasingBlockedReasonSql(),
      },
      joins: [
        { table: purchaseItems, on: eq(purchaseItems.id, purchaseItemAllocations.purchaseItemId), type: 'inner' },
        { table: inventoryItems, on: eq(inventoryItems.id, purchaseItems.inventoryItemId), type: 'inner' },
        { table: uom, on: eq(uom.id, purchaseItemAllocations.uomId), type: 'inner' },
        { table: purchases, on: eq(purchases.id, purchaseItems.purchaseId), type: 'inner' },
        { table: primaryUom, on: eq(primaryUom.id, inventoryItems.uomId), type: 'inner' },
        { table: suppliers, on: eq(suppliers.id, purchaseItemAllocations.supplierId), type: 'inner' },
        { table: parties, on: eq(parties.id, suppliers.partyId), type: 'inner' },
      ],
      where: and(
        filter.supplierId ? eq(purchaseItemAllocations.supplierId, filter.supplierId) : undefined,
        filter.siteId ? eq(purchaseItems.siteId, filter.siteId) : undefined,
        filter.purchasingOrganizationId
          ? eq(purchases.purchasingOrganizationId, filter.purchasingOrganizationId)
          : undefined,
        filter.purchaseId ? eq(purchases.id, filter.purchaseId) : undefined,
        filter.allocationIds ? inArray(purchaseItemAllocations.id, filter.allocationIds) : undefined,
        filter.released === undefined
          ? undefined
          : filter.released
            ? isNotNull(purchaseItemAllocations.releasedAt)
            : isNull(purchaseItemAllocations.releasedAt),
      ),
      orderBy: [asc(purchases.purchaseNumber), asc(inventoryItems.name)],
    });
  }

  // Deletes the allocations of a purchase's items that no schedule line ever put on a PO, returning them
  async deleteUnscheduledForPurchase(purchaseId: string): Promise<PurchaseItemAllocation[]> {
    const itemsOfPurchase = this.db
      .select({ id: purchaseItems.id })
      .from(purchaseItems)
      .where(eq(purchaseItems.purchaseId, purchaseId));
    const scheduleLine = this.db
      .select({ one: sql`1` })
      .from(purchaseOrderScheduleLines)
      .where(eq(purchaseOrderScheduleLines.purchaseItemAllocationId, purchaseItemAllocations.id));
    return this.db
      .delete(purchaseItemAllocations)
      .where(and(inArray(purchaseItemAllocations.purchaseItemId, itemsOfPurchase), notExists(scheduleLine)))
      .returning();
  }

  // Returns the unit price an allocation is ordered at, rejecting one without a price and naming its item
  requireUnitPrice(allocation: Pick<PurchaseItemAllocation, 'unitPrice'> & { inventoryItemName: string }): bigint {
    if (allocation.unitPrice !== null) return allocation.unitPrice;
    throw new BadRequestException({
      label: 'Price Missing',
      detail: `"${allocation.inventoryItemName}" has no unit price on its allocation. Price it before ordering.`,
    });
  }

  // Loads an allocation of the given purchase, throwing when it is not on it
  async findOnPurchaseOrThrow(purchaseId: string, allocationId: string): Promise<PurchaseAllocationRow> {
    const allocation = await this.findDetailOnPurchase(purchaseId, allocationId);
    if (!allocation) throw new NotFoundException('Allocation not found.');
    return allocation;
  }

  // Rejects an entered allocation on a purchase that requires quotations; its allocations come from quotation lines
  assertEnteredAllowed(purchase: AllocationPurchase): void {
    if (!purchase.quotationsRequired) return;
    throw new BadRequestException({
      label: 'Allocate From Quotations',
      detail: `"${purchase.purchaseNumber}" requires quotations, so its items are allocated from posted quotation lines.`,
    });
  }

  // Stamps the given allocations released by the user at the moment, or clears their release, in one statement
  async setReleased(allocationIds: string[], release: { at: Date; by: string | null } | null): Promise<void> {
    if (allocationIds.length === 0) return;
    await this.db
      .update(purchaseItemAllocations)
      .set({ releasedAt: release ? release.at : null, releasedBy: release ? release.by : null })
      .where(inArray(purchaseItemAllocations.id, allocationIds));
  }

  // Selects an allocation with its supplier's name and site (an internal supplier's), item name, unit symbol, the number
  // of the quotation it was awarded from, the units its supplier offers the item in, whether its
  // purchase stopped receiving, how far its schedule lines got and why the site has blocked buying its item
  private selection() {
    return {
      ...getColumns(purchaseItemAllocations),
      contentUomSymbol: contentUomSymbolOf(purchaseItemAllocations.contentUomId),
      supplierName: parties.displayName,
      supplyingSiteId: suppliers.supplyingSiteId,
      inventoryItemId: inventoryItems.id,
      inventoryItemName: inventoryItems.name,
      uomSymbol: uom.symbol,
      quotationNumber: supplierQuotations.quotationNumber,
      soldUomIds: supplierOfferedUomIds(purchaseItemAllocations.supplierId, inventoryItems.id),
      receivingClosed: sql<boolean>`exists (${this.db
        .select({ one: sql`1` })
        .from(purchases)
        .where(and(eq(purchases.id, purchaseItems.purchaseId), isNotNull(purchases.receivingClosedAt)))})`,
      expectedDeliveryDate: allocationExpectedDelivery(purchaseItemAllocations.id),
      progress: allocationProgress(),
      purchasingBlockedReason: this.purchasingBlockedReasonSql(),
    };
  }

  // Why the purchase item's site has blocked buying the allocation's item, or null while it has not
  private purchasingBlockedReasonSql() {
    return sql<string | null>`(${this.db
      .select({ reason: inventoryItemSites.blockedReason })
      .from(inventoryItemSites)
      .where(
        and(
          eq(inventoryItemSites.siteId, purchaseItems.siteId),
          eq(inventoryItemSites.inventoryItemId, inventoryItems.id),
          eq(inventoryItemSites.status, SiteItemStatusValues.BLOCKED),
        ),
      )})`;
  }

  // Joins the purchase item the allocation sources, its inventory item, the allocation's unit and its supplier's party
  private itemJoins(): RepositoryJoin[] {
    return [
      { table: purchaseItems, on: eq(purchaseItems.id, purchaseItemAllocations.purchaseItemId), type: 'inner' },
      { table: inventoryItems, on: eq(inventoryItems.id, purchaseItems.inventoryItemId), type: 'inner' },
      { table: uom, on: eq(uom.id, purchaseItemAllocations.uomId), type: 'inner' },
      { table: suppliers, on: eq(suppliers.id, purchaseItemAllocations.supplierId), type: 'inner' },
      { table: parties, on: eq(parties.id, suppliers.partyId), type: 'inner' },
    ];
  }

  // Joins the quotation line the allocation was awarded from, when any
  private termJoins() {
    return [
      {
        table: supplierQuotationItems,
        on: eq(supplierQuotationItems.id, purchaseItemAllocations.supplierQuotationItemId),
      },
      { table: supplierQuotations, on: eq(supplierQuotations.id, supplierQuotationItems.quotationId) },
    ];
  }
}
