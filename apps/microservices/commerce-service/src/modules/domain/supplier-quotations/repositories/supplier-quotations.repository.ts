import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService, type RepositoryJoin } from '@vritti/api-sdk/database';
import {
  and,
  asc,
  eq,
  getColumns,
  gte,
  inArray,
  isNotNull,
  isNull,
  like,
  lte,
  not,
  or,
  type SQL,
  sql,
} from '@vritti/api-sdk/drizzle-orm';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import {
  contentUomSymbolOf,
  inventoryItemMrps,
  inventoryItems,
  type NewSupplierQuotationItem,
  parties,
  purchaseItems,
  purchases,
  quotationItemScalesOf,
  type SupplierPriceScale,
  type SupplierQuotation,
  type SupplierQuotationItem,
  supplierQuotationItemScales,
  supplierQuotationItems,
  supplierQuotationPostingChanges,
  supplierQuotations,
  suppliers,
  uom,
} from '@/db/schema';

export type SupplierQuotationRow = SupplierQuotation & { supplierName: string; purchaseNumber: string | null };

export type SupplierQuotationCounts = {
  itemCount: number;
  postingChangeCount: number;
};

export type SupplierQuotationItemRow = SupplierQuotationItem & {
  contentUomSymbol: string | null;
  scales: SupplierPriceScale[];
  inventoryItemName: string;
  uomSymbol: string;
  currencyCode: string;
  matchingMrpId: string | null;
};

export type PurchaseQuotationRow = {
  id: string;
  purchasingOrganizationId: string;
  quotationNumber: string;
  supplierId: string;
  supplierName: string;
  isPosted: boolean;
  validFrom: string;
  validTo: string | null;
  currencyCode: string;
};

export type PurchaseQuotationTableRow = PurchaseQuotationRow & { itemCount: number; pricedItemCount: number };

export type PurchaseQuotationItemRow = {
  id: string;
  quotationId: string;
  purchaseItemId: string;
  inventoryItemId: string;
  inventoryItemName: string;
  uomId: string;
  uomSymbol: string;
  unitPrice: bigint;
  contentUomId: string | null;
  contentUnitPrice: bigint | null;
  contentUomSymbol: string | null;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
  currencyCode: string;
};

export type PurchaseItemQuoteRow = PurchaseQuotationItemRow & {
  quotationNumber: string;
  supplierId: string;
  supplierName: string;
  isPosted: boolean;
  validFrom: string;
  validTo: string | null;
};

export type PurchaseQuotationItemTermsRow = {
  id: string;
  quotationId: string;
  supplierId: string;
  purchaseItemId: string;
  inventoryItemId: string;
  uomId: string;
  currencyCode: string;
  unitPrice: bigint;
  contentUomId: string | null;
  contentUnitPrice: bigint | null;
  contentUomSymbol: string | null;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
  scales: SupplierPriceScale[];
};

export type QuotedPurchaseItem = { supplierId: string; quotationNumber: string; purchaseItemId: string };

@Injectable()
export class SupplierQuotationsDomainRepository extends PrimaryBaseRepository<typeof supplierQuotations> {
  constructor(database: PrimaryDatabaseService) {
    super(database, supplierQuotations);
  }

  // Returns one page of the quotations the request can read, each with its supplier's name and the purchase that
  // requested it, filtered and ordered by already-built clauses
  findForTable(options: {
    where?: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: SupplierQuotationRow[]; count: number }> {
    return this.findAllAndCount<SupplierQuotationRow>({
      select: this.quotationSelection(),
      joins: this.quotationJoins(),
      where: options.where,
      orderBy: options.orderBy,
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Loads a quotation the request can read with its supplier's name and the purchase that requested it
  async findRow(quotationId: string): Promise<SupplierQuotationRow | undefined> {
    const [row] = await this.findAllWithSelect<SupplierQuotationRow>({
      select: this.quotationSelection(),
      joins: this.quotationJoins(),
      where: eq(supplierQuotations.id, quotationId),
    });
    return row;
  }

  // Counts a quotation's lines, throwing when it is out of reach
  async findCountsOrThrow(quotationId: string): Promise<SupplierQuotationCounts> {
    const counts = await this.findById<SupplierQuotationCounts>(quotationId, { select: this.counts() });
    if (!counts) throw new NotFoundException('Quotation not found.');
    return counts;
  }

  // Selects a quotation with its supplier's name and the number of the purchase that requested it
  private quotationSelection() {
    return {
      ...getColumns(supplierQuotations),
      supplierName: parties.displayName,
      purchaseNumber: purchases.purchaseNumber,
    };
  }

  // Joins a quotation's supplier for its name and the purchase that requested it, if any
  private quotationJoins(): RepositoryJoin[] {
    return [
      ...this.supplierJoins(),
      { table: purchases, on: eq(purchases.id, supplierQuotations.purchaseId), type: 'left' },
    ];
  }

  // Returns the supplier's quotation numbers that start with the prefix
  async findNumbersStartingWith(supplierId: string, prefix: string): Promise<string[]> {
    const rows = await this.findAllWithSelect<{ quotationNumber: string }>({
      select: { quotationNumber: supplierQuotations.quotationNumber },
      where: and(eq(supplierQuotations.supplierId, supplierId), like(supplierQuotations.quotationNumber, `${prefix}%`)),
    });
    return rows.map((row) => row.quotationNumber);
  }

  // Returns the quotations a purchase requested with the supplier's name and whether each is posted
  findForPurchase(purchaseId: string): Promise<PurchaseQuotationRow[]> {
    return this.findAllWithSelect<PurchaseQuotationRow>({
      select: this.purchaseQuotationSelection(),
      joins: this.supplierJoins(),
      where: eq(supplierQuotations.purchaseId, purchaseId),
      orderBy: [asc(supplierQuotations.createdAt)],
    });
  }

  // Returns one page of the quotations a purchase requested with the supplier's name, whether each is posted
  // and how many of its lines are priced
  findForPurchaseTable(
    purchaseId: string,
    options: { where?: SQL; orderBy: SQL[]; limit: number; offset: number },
  ): Promise<{ result: PurchaseQuotationTableRow[]; count: number }> {
    return this.findAllAndCount<PurchaseQuotationTableRow>({
      select: {
        ...this.purchaseQuotationSelection(),
        itemCount: this.db.$count(
          supplierQuotationItems,
          eq(supplierQuotationItems.quotationId, supplierQuotations.id),
        ),
        pricedItemCount: this.db.$count(
          supplierQuotationItems,
          and(
            eq(supplierQuotationItems.quotationId, supplierQuotations.id),
            sql`${supplierQuotationItems.unitPrice} > 0`,
          ),
        ),
      },
      joins: this.supplierJoins(),
      where: and(eq(supplierQuotations.purchaseId, purchaseId), options.where),
      orderBy: options.orderBy,
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Returns one page of the purchase's quotation lines that quote a purchase item, each with its quotation and supplier and
  // whether it is posted to the site, filtered and ordered by already-built clauses
  findForPurchaseItemTable(
    purchaseId: string,
    purchaseItemId: string,
    options: { where?: SQL; orderBy: SQL[]; limit: number; offset: number },
  ): Promise<{ result: PurchaseItemQuoteRow[]; count: number }> {
    return this.findAllAndCount<PurchaseItemQuoteRow>({
      select: {
        ...this.purchaseQuotationItemSelection(),
        quotationNumber: supplierQuotations.quotationNumber,
        supplierId: supplierQuotations.supplierId,
        supplierName: parties.displayName,
        isPosted: this.isPosted(),
        validFrom: supplierQuotations.validFrom,
        validTo: supplierQuotations.validTo,
      },
      joins: [...this.supplierJoins(), ...this.purchaseQuotationItemJoins()],
      where: and(eq(supplierQuotations.purchaseId, purchaseId), eq(purchaseItems.id, purchaseItemId), options.where),
      orderBy: options.orderBy,
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Returns the ids of a quotation's lines that quote an item of the purchase it was requested for
  async findLineIdsForPurchase(purchaseId: string, quotationId: string): Promise<string[]> {
    const rows = await this.findAllWithSelect<{ id: string }>({
      select: { id: supplierQuotationItems.id },
      joins: [
        {
          table: supplierQuotationItems,
          on: eq(supplierQuotationItems.quotationId, supplierQuotations.id),
          type: 'inner',
        },
        this.quotedPurchaseItemJoin(),
      ],
      where: and(eq(supplierQuotations.id, quotationId), eq(supplierQuotations.purchaseId, purchaseId)),
    });
    return _.uniq(_.map(rows, 'id'));
  }

  // Returns the lines of a purchase's quotations that quote the given purchase items, with the item's name and the
  // unit's symbol
  findItemsForPurchaseItems(purchaseId: string, purchaseItemIds: string[]): Promise<PurchaseQuotationItemRow[]> {
    if (purchaseItemIds.length === 0) return Promise.resolve([]);
    return this.findAllWithSelect<PurchaseQuotationItemRow>({
      select: this.purchaseQuotationItemSelection(),
      joins: this.purchaseQuotationItemJoins(),
      where: and(eq(supplierQuotations.purchaseId, purchaseId), inArray(purchaseItems.id, purchaseItemIds)),
      orderBy: [asc(inventoryItems.name)],
    });
  }

  // Returns the given lines of the purchase's quotations that are posted to the site or its whole purchasing
  // organization and valid on the day
  findPostedItemsForPurchase(
    purchaseId: string,
    quotationItemIds: string[],
    onDate: string,
  ): Promise<PurchaseQuotationItemTermsRow[]> {
    return this.findAllWithSelect<PurchaseQuotationItemTermsRow>({
      select: {
        id: supplierQuotationItems.id,
        quotationId: supplierQuotationItems.quotationId,
        supplierId: supplierQuotations.supplierId,
        purchaseItemId: purchaseItems.id,
        inventoryItemId: supplierQuotationItems.inventoryItemId,
        uomId: supplierQuotationItems.uomId,
        currencyCode: supplierQuotations.currencyCode,
        unitPrice: supplierQuotationItems.unitPrice,
        contentUomId: supplierQuotationItems.contentUomId,
        contentUnitPrice: supplierQuotationItems.contentUnitPrice,
        contentUomSymbol: contentUomSymbolOf(supplierQuotationItems.contentUomId),
        schemeBuyQty: supplierQuotationItems.schemeBuyQty,
        schemeFreeQty: supplierQuotationItems.schemeFreeQty,
        scales: quotationItemScalesOf(supplierQuotationItems.id),
      },
      joins: [
        {
          table: supplierQuotationItems,
          on: eq(supplierQuotationItems.quotationId, supplierQuotations.id),
          type: 'inner',
        },
        this.quotedPurchaseItemJoin(),
      ],
      where: and(
        eq(supplierQuotations.purchaseId, purchaseId),
        inArray(supplierQuotationItems.id, quotationItemIds),
        this.isPosted(),
        lte(supplierQuotations.validFrom, onDate),
        or(isNull(supplierQuotations.validTo), gte(supplierQuotations.validTo, onDate)),
      ),
    });
  }

  // Returns the draft a supplier has for a purchase, if any
  async findDraftForPurchase(purchaseId: string, supplierId: string): Promise<SupplierQuotation | undefined> {
    const [draft] = await this.db
      .select()
      .from(supplierQuotations)
      .where(
        and(
          eq(supplierQuotations.purchaseId, purchaseId),
          eq(supplierQuotations.supplierId, supplierId),
          not(this.isPosted()),
        ),
      )
      .limit(1);
    return draft;
  }

  // Returns the purchase items suppliers already have a quotation of the purchase for, one supplier's or every one's: a
  // draft, or a posted one that has not ended by the day
  findQuotedPurchaseItems(purchaseId: string, onDate: string, supplierId?: string): Promise<QuotedPurchaseItem[]> {
    return this.findAllWithSelect<QuotedPurchaseItem>({
      select: {
        supplierId: supplierQuotations.supplierId,
        quotationNumber: supplierQuotations.quotationNumber,
        purchaseItemId: purchaseItems.id,
      },
      joins: [
        {
          table: supplierQuotationItems,
          on: eq(supplierQuotationItems.quotationId, supplierQuotations.id),
          type: 'inner',
        },
        this.quotedPurchaseItemJoin(),
      ],
      where: and(
        eq(supplierQuotations.purchaseId, purchaseId),
        supplierId ? eq(supplierQuotations.supplierId, supplierId) : undefined,
        or(not(this.isPosted()), isNull(supplierQuotations.validTo), gte(supplierQuotations.validTo, onDate)),
      ),
    });
  }

  // Counts, per purchase item, the suppliers whose quotation for the purchase quotes it, is posted and is valid on the day
  async countQuotingSuppliersByItem(
    purchaseId: string,
    purchaseItemIds: string[],
    onDate: string,
  ): Promise<Map<string, number>> {
    if (purchaseItemIds.length === 0) return new Map();
    const rows = await this.db
      .select({
        purchaseItemId: purchaseItems.id,
        count: sql<number>`count(distinct ${supplierQuotations.supplierId})::int`.mapWith(Number),
      })
      .from(supplierQuotations)
      .innerJoin(supplierQuotationItems, eq(supplierQuotationItems.quotationId, supplierQuotations.id))
      .innerJoin(purchaseItems, this.quotesPurchaseItem())
      .where(
        and(
          eq(supplierQuotations.purchaseId, purchaseId),
          inArray(purchaseItems.id, purchaseItemIds),
          this.isPosted(),
          lte(supplierQuotations.validFrom, onDate),
          or(isNull(supplierQuotations.validTo), gte(supplierQuotations.validTo, onDate)),
        ),
      )
      .groupBy(purchaseItems.id);
    return new Map(rows.map((row) => [row.purchaseItemId, row.count]));
  }

  // Inserts quotation lines
  async insertItems(rows: Omit<NewSupplierQuotationItem, 'organizationId'>[]): Promise<void> {
    await this.db.insert(supplierQuotationItems).values(rows);
  }

  // Selects a quotation a purchase requested with its supplier's name and whether it is posted to the site
  private purchaseQuotationSelection() {
    return {
      id: supplierQuotations.id,
      purchasingOrganizationId: supplierQuotations.purchasingOrganizationId,
      quotationNumber: supplierQuotations.quotationNumber,
      supplierId: supplierQuotations.supplierId,
      supplierName: parties.displayName,
      isPosted: this.isPosted(),
      validFrom: supplierQuotations.validFrom,
      validTo: supplierQuotations.validTo,
      currencyCode: supplierQuotations.currencyCode,
    };
  }

  // Joins a quotation's supplier and its party for the supplier's name
  private supplierJoins(): RepositoryJoin[] {
    return [
      { table: suppliers, on: eq(suppliers.id, supplierQuotations.supplierId), type: 'inner' },
      { table: parties, on: eq(parties.id, suppliers.partyId), type: 'inner' },
    ];
  }

  // Selects a purchase quotation line with the item's name, the unit's symbol and the quotation's currency
  private purchaseQuotationItemSelection() {
    return {
      id: supplierQuotationItems.id,
      quotationId: supplierQuotationItems.quotationId,
      purchaseItemId: purchaseItems.id,
      inventoryItemId: supplierQuotationItems.inventoryItemId,
      inventoryItemName: inventoryItems.name,
      uomId: supplierQuotationItems.uomId,
      uomSymbol: uom.symbol,
      unitPrice: supplierQuotationItems.unitPrice,
      contentUomId: supplierQuotationItems.contentUomId,
      contentUnitPrice: supplierQuotationItems.contentUnitPrice,
      contentUomSymbol: contentUomSymbolOf(supplierQuotationItems.contentUomId),
      schemeBuyQty: supplierQuotationItems.schemeBuyQty,
      schemeFreeQty: supplierQuotationItems.schemeFreeQty,
      currencyCode: supplierQuotations.currencyCode,
    };
  }

  // Joins a quotation line's quotation, item and unit
  private purchaseQuotationItemJoins(): RepositoryJoin[] {
    return [
      {
        table: supplierQuotationItems,
        on: eq(supplierQuotationItems.quotationId, supplierQuotations.id),
        type: 'inner',
      },
      { table: inventoryItems, on: eq(inventoryItems.id, supplierQuotationItems.inventoryItemId), type: 'inner' },
      { table: uom, on: eq(uom.id, supplierQuotationItems.uomId), type: 'inner' },
      this.quotedPurchaseItemJoin(),
    ];
  }

  // Joins the items of the quotation's purchase a line quotes: one row for each, so a line for an item bought for two
  // sites comes twice
  private quotedPurchaseItemJoin(): RepositoryJoin {
    return { table: purchaseItems, on: this.quotesPurchaseItem(), type: 'inner' };
  }

  // Matches a purchase's item to the lines of its quotations that quote it: those for the same inventory item
  private quotesPurchaseItem(): SQL {
    return and(
      eq(purchaseItems.purchaseId, supplierQuotations.purchaseId),
      eq(purchaseItems.inventoryItemId, supplierQuotationItems.inventoryItemId),
    ) as SQL;
  }

  // Matches a quotation posted to its purchasing organization
  private isPosted(): SQL {
    return isNotNull(supplierQuotations.postedAt);
  }

  async findByNumber(supplierId: string, quotationNumber: string): Promise<SupplierQuotation | undefined> {
    return this.model.findFirst({ where: { supplierId, quotationNumber } }) as Promise<SupplierQuotation | undefined>;
  }

  // Returns a quotation's lines with the item's name, the unit's symbol, the supplier's currency and the item's recorded
  // MRP equal to the quoted one, when it has one
  async findItems(quotationId: string): Promise<SupplierQuotationItemRow[]> {
    const rows = await this.db
      .select({
        ...getColumns(supplierQuotationItems),
        contentUomSymbol: contentUomSymbolOf(supplierQuotationItems.contentUomId),
        scales: quotationItemScalesOf(supplierQuotationItems.id),
        inventoryItemName: inventoryItems.name,
        uomSymbol: uom.symbol,
        currencyCode: supplierQuotations.currencyCode,
        matchingMrpId: inventoryItemMrps.id,
      })
      .from(supplierQuotationItems)
      .innerJoin(supplierQuotations, eq(supplierQuotations.id, supplierQuotationItems.quotationId))
      .innerJoin(inventoryItems, eq(inventoryItems.id, supplierQuotationItems.inventoryItemId))
      .innerJoin(uom, eq(uom.id, supplierQuotationItems.uomId))
      .leftJoin(
        inventoryItemMrps,
        and(
          eq(inventoryItemMrps.inventoryItemId, supplierQuotationItems.inventoryItemId),
          eq(inventoryItemMrps.uomId, supplierQuotationItems.uomId),
          eq(inventoryItemMrps.currencyCode, supplierQuotations.currencyCode),
          eq(inventoryItemMrps.amount, supplierQuotationItems.mrp),
        ),
      )
      .where(eq(supplierQuotationItems.quotationId, quotationId))
      .orderBy(asc(inventoryItems.name));
    return rows as SupplierQuotationItemRow[];
  }

  async findItem(quotationId: string, id: string): Promise<SupplierQuotationItem | undefined> {
    const [row] = await this.db
      .select()
      .from(supplierQuotationItems)
      .where(and(eq(supplierQuotationItems.id, id), eq(supplierQuotationItems.quotationId, quotationId)))
      .limit(1);
    return row as SupplierQuotationItem | undefined;
  }

  async findItemByInventoryItem(
    quotationId: string,
    inventoryItemId: string,
    uomId: string,
    mrp: bigint | null,
  ): Promise<SupplierQuotationItem | undefined> {
    const [row] = await this.db
      .select()
      .from(supplierQuotationItems)
      .where(
        and(
          eq(supplierQuotationItems.quotationId, quotationId),
          eq(supplierQuotationItems.inventoryItemId, inventoryItemId),
          eq(supplierQuotationItems.uomId, uomId),
          mrp === null ? isNull(supplierQuotationItems.mrp) : eq(supplierQuotationItems.mrp, mrp),
        ),
      )
      .limit(1);
    return row as SupplierQuotationItem | undefined;
  }

  async insertItem(data: Omit<NewSupplierQuotationItem, 'organizationId'>): Promise<SupplierQuotationItem> {
    const [row] = await this.db.insert(supplierQuotationItems).values(data).returning();
    return row as SupplierQuotationItem;
  }

  async updateItem(id: string, data: Partial<NewSupplierQuotationItem>): Promise<void> {
    await this.db.update(supplierQuotationItems).set(data).where(eq(supplierQuotationItems.id, id));
  }

  // Replaces a quotation line's quantity breaks with the ones given, none when empty
  async setItemScales(
    item: Pick<SupplierQuotationItem, 'id' | 'quotationId'>,
    scales: SupplierPriceScale[],
  ): Promise<void> {
    await this.db.delete(supplierQuotationItemScales).where(eq(supplierQuotationItemScales.quotationItemId, item.id));
    if (scales.length === 0) return;
    await this.db.insert(supplierQuotationItemScales).values(
      scales.map((scale) => ({
        quotationId: item.quotationId,
        quotationItemId: item.id,
        fromQty: scale.fromQty,
        unitPrice: BigInt(scale.unitPrice),
        contentUnitPrice: scale.contentUnitPrice === null ? null : BigInt(scale.contentUnitPrice),
      })),
    );
  }

  async deleteItem(id: string): Promise<void> {
    await this.db.delete(supplierQuotationItems).where(eq(supplierQuotationItems.id, id));
  }

  // Marks the quotation posted to its purchasing organization by the user, or not posted when null
  async setPosting(id: string, postedBy: string | null, posted: boolean): Promise<void> {
    await this.db
      .update(supplierQuotations)
      .set({ postedAt: posted ? new Date() : null, postedBy: posted ? postedBy : null })
      .where(eq(supplierQuotations.id, id));
  }

  // Counts the rows each of a quotation's list tabs shows: its lines
  private counts() {
    return {
      itemCount: this.db.$count(supplierQuotationItems, eq(supplierQuotationItems.quotationId, supplierQuotations.id)),
      postingChangeCount: this.db.$count(
        supplierQuotationPostingChanges,
        eq(supplierQuotationPostingChanges.quotationId, supplierQuotations.id),
      ),
    };
  }
}
