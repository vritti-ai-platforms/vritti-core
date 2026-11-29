import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService, type RepositoryJoin } from '@vritti/api-sdk/database';
import {
  and,
  asc,
  desc,
  eq,
  exists,
  getColumns,
  gte,
  inArray,
  isNotNull,
  isNull,
  like,
  lte,
  or,
  type SQL,
  sql,
} from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import {
  currentSiteId,
  inventoryItemMrps,
  inventoryItems,
  type NewSupplierQuotationItem,
  parties,
  type SupplierQuotation,
  type SupplierQuotationItem,
  type SupplierQuotationSite,
  siteDocumentWithLegalEntityRowsWritableExpression,
  supplierQuotationItems,
  supplierQuotationSites,
  supplierQuotations,
  suppliers,
  uom,
  writableWithLegalEntitySitesExpression,
} from '@/db/schema';

export type SupplierQuotationTableRow = SupplierQuotation & { itemCount: number; siteCount: number; canWrite: boolean };

export type SupplierQuotationRow = SupplierQuotation & { canWrite: boolean };

export type SupplierQuotationCounts = { itemCount: number; siteCount: number };

export type SupplierQuotationSiteRow = SupplierQuotationSite & { canRemove: boolean };

export type SupplierQuotationItemRow = SupplierQuotationItem & {
  inventoryItemName: string;
  uomSymbol: string;
  currencyCode: string;
  mrpAmount: bigint | null;
};

export type PurchaseQuotationRow = {
  id: string;
  legalEntityId: string | null;
  siteId: string | null;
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
  purchaseItemId: string | null;
  inventoryItemId: string;
  inventoryItemName: string;
  uomId: string;
  uomSymbol: string;
  unitPrice: bigint;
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
  purchaseItemId: string | null;
  inventoryItemId: string;
  uomId: string;
  currencyCode: string;
  unitPrice: bigint;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
};

export type SiteOwnedQuotation = SupplierQuotation & { siteId: string };

@Injectable()
export class SupplierQuotationsDomainRepository extends PrimaryBaseRepository<typeof supplierQuotations> {
  constructor(database: PrimaryDatabaseService) {
    super(database, supplierQuotations);
  }

  // Returns a supplier's quotations with their line and posted-site counts, only those posted to the named site when one
  // is named; RLS keeps a site workspace to its own quotations and those posted to it or to the legal entity
  findForSupplierTable(
    supplierId: string,
    options: { siteId?: string; where?: SQL; orderBy?: SQL[]; limit: number; offset: number },
  ): Promise<{ result: SupplierQuotationTableRow[]; count: number }> {
    const scope = and(
      eq(supplierQuotations.supplierId, supplierId),
      options.siteId
        ? sql`EXISTS (
            SELECT 1 FROM ${supplierQuotationSites} qs
            WHERE qs.quotation_id = ${supplierQuotations}.id AND qs.site_id = ${options.siteId}
          )`
        : undefined,
    );
    return this.findAllAndCount<SupplierQuotationTableRow>({
      select: {
        ...getColumns(supplierQuotations),
        itemCount: sql<number>`(
          SELECT count(*)::int FROM ${supplierQuotationItems} qi WHERE qi.quotation_id = ${supplierQuotations}.id
        )`.mapWith(Number),
        siteCount: sql<number>`(
          SELECT count(*)::int FROM ${supplierQuotationSites} qs WHERE qs.quotation_id = ${supplierQuotations}.id
        )`.mapWith(Number),
        canWrite: writableWithLegalEntitySitesExpression(supplierQuotations),
      },
      where: options.where ? and(scope, options.where) : scope,
      orderBy: options.orderBy?.length ? options.orderBy : [desc(supplierQuotations.validFrom)],
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Loads one of a supplier's quotations the request can read, with whether the request can change it
  async findForSupplier(supplierId: string, quotationId: string): Promise<SupplierQuotationRow | undefined> {
    const [row] = await this.findAllWithSelect<SupplierQuotationRow>({
      select: this.rowSelection(),
      where: and(eq(supplierQuotations.id, quotationId), eq(supplierQuotations.supplierId, supplierId)),
    });
    return row;
  }

  // Loads a quotation the request can read, with whether the request can change it
  async findRow(quotationId: string): Promise<SupplierQuotationRow | undefined> {
    const [row] = await this.findAllWithSelect<SupplierQuotationRow>({
      select: this.rowSelection(),
      where: eq(supplierQuotations.id, quotationId),
    });
    return row;
  }

  // Counts a quotation's lines and the sites it is posted to, only one of the supplier's when a supplier is named,
  // throwing when it is out of reach
  async findCountsOrThrow(quotationId: string, supplierId?: string): Promise<SupplierQuotationCounts> {
    const counts = await this.findById<SupplierQuotationCounts>(quotationId, {
      select: this.counts(),
      where: supplierId ? eq(supplierQuotations.supplierId, supplierId) : undefined,
    });
    if (!counts) throw new NotFoundException('Quotation not found.');
    return counts;
  }

  // Selects a quotation with whether the request can change it: its owner, or the legal entity for its sites'
  private rowSelection() {
    return { ...getColumns(supplierQuotations), canWrite: writableWithLegalEntitySitesExpression(supplierQuotations) };
  }

  // Loads a quotation the request's site owns, rejecting one another site posted to it
  async findOwnedByRequestSiteOrThrow(quotationId: string): Promise<SiteOwnedQuotation> {
    const [quotation] = await this.findAllWithSelect<SiteOwnedQuotation>({
      where: and(eq(supplierQuotations.id, quotationId), eq(supplierQuotations.siteId, currentSiteId())),
    });
    if (quotation) return quotation;
    throw new BadRequestException({
      label: 'Quotation of Another Site',
      detail: 'This quotation is posted to this site from elsewhere. Only its owner and the legal entity change it.',
    });
  }

  // Rejects changing a quotation the request's site does not own — one another site posted to it
  async assertOwnedByRequestSite(quotationId: string): Promise<void> {
    const owned = await this.exists(
      and(eq(supplierQuotations.id, quotationId), eq(supplierQuotations.siteId, currentSiteId())) as SQL,
    );
    if (owned) return;
    throw new BadRequestException({
      label: 'Quotation of Another Site',
      detail: 'This quotation is posted to this site from elsewhere. Only its owner and the legal entity change it.',
    });
  }

  // The quotation's posting to the request's site, throwing when it is not posted here
  async findPostingAtRequestSiteOrThrow(quotationId: string): Promise<SupplierQuotationSite> {
    const [row] = await this.db
      .select()
      .from(supplierQuotationSites)
      .where(
        and(eq(supplierQuotationSites.quotationId, quotationId), eq(supplierQuotationSites.siteId, currentSiteId())),
      )
      .limit(1);
    if (!row) throw new NotFoundException('The quotation is not posted to this site.');
    return row as SupplierQuotationSite;
  }

  // Returns the supplier's quotation numbers that start with the prefix
  async findNumbersStartingWith(supplierId: string, prefix: string): Promise<string[]> {
    const rows = await this.findAllWithSelect<{ quotationNumber: string }>({
      select: { quotationNumber: supplierQuotations.quotationNumber },
      where: and(eq(supplierQuotations.supplierId, supplierId), like(supplierQuotations.quotationNumber, `${prefix}%`)),
    });
    return rows.map((row) => row.quotationNumber);
  }

  // Returns the quotations a purchase requested with the supplier's name and whether each is posted to the site
  findForPurchase(purchaseId: string, siteId: string): Promise<PurchaseQuotationRow[]> {
    return this.findAllWithSelect<PurchaseQuotationRow>({
      select: this.purchaseQuotationSelection(siteId),
      joins: this.supplierJoins(),
      where: eq(supplierQuotations.purchaseId, purchaseId),
      orderBy: [asc(supplierQuotations.createdAt)],
    });
  }

  // Returns one page of the quotations a purchase requested with the supplier's name, whether each is posted to the site
  // and how many of its lines are priced
  findForPurchaseTable(
    purchaseId: string,
    siteId: string,
    options: { where?: SQL; orderBy: SQL[]; limit: number; offset: number },
  ): Promise<{ result: PurchaseQuotationTableRow[]; count: number }> {
    return this.findAllAndCount<PurchaseQuotationTableRow>({
      select: {
        ...this.purchaseQuotationSelection(siteId),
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
    siteId: string,
    options: { where?: SQL; orderBy: SQL[]; limit: number; offset: number },
  ): Promise<{ result: PurchaseItemQuoteRow[]; count: number }> {
    return this.findAllAndCount<PurchaseItemQuoteRow>({
      select: {
        ...this.purchaseQuotationItemSelection(),
        quotationNumber: supplierQuotations.quotationNumber,
        supplierId: supplierQuotations.supplierId,
        supplierName: parties.displayName,
        isPosted: this.postedToSite(siteId),
        validFrom: supplierQuotations.validFrom,
        validTo: supplierQuotations.validTo,
      },
      joins: [...this.supplierJoins(), ...this.purchaseQuotationItemJoins()],
      where: and(
        eq(supplierQuotations.purchaseId, purchaseId),
        eq(supplierQuotationItems.purchaseItemId, purchaseItemId),
        options.where,
      ),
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
      ],
      where: and(
        eq(supplierQuotations.id, quotationId),
        eq(supplierQuotations.purchaseId, purchaseId),
        isNotNull(supplierQuotationItems.purchaseItemId),
      ),
    });
    return rows.map((row) => row.id);
  }

  // Returns the lines of a purchase's quotations that quote the given purchase items, with the item's name and the
  // unit's symbol
  findItemsForPurchaseItems(purchaseId: string, purchaseItemIds: string[]): Promise<PurchaseQuotationItemRow[]> {
    if (purchaseItemIds.length === 0) return Promise.resolve([]);
    return this.findAllWithSelect<PurchaseQuotationItemRow>({
      select: this.purchaseQuotationItemSelection(),
      joins: this.purchaseQuotationItemJoins(),
      where: and(
        eq(supplierQuotations.purchaseId, purchaseId),
        inArray(supplierQuotationItems.purchaseItemId, purchaseItemIds),
      ),
      orderBy: [asc(inventoryItems.name)],
    });
  }

  // Returns the given lines of the purchase's quotations that are posted to the site or its legal entity and valid on
  // the day
  findPostedItemsForPurchase(
    purchaseId: string,
    siteId: string,
    quotationItemIds: string[],
    onDate: string,
  ): Promise<PurchaseQuotationItemTermsRow[]> {
    return this.findAllWithSelect<PurchaseQuotationItemTermsRow>({
      select: {
        id: supplierQuotationItems.id,
        quotationId: supplierQuotationItems.quotationId,
        supplierId: supplierQuotations.supplierId,
        purchaseItemId: supplierQuotationItems.purchaseItemId,
        inventoryItemId: supplierQuotationItems.inventoryItemId,
        uomId: supplierQuotationItems.uomId,
        currencyCode: supplierQuotations.currencyCode,
        unitPrice: supplierQuotationItems.unitPrice,
        schemeBuyQty: supplierQuotationItems.schemeBuyQty,
        schemeFreeQty: supplierQuotationItems.schemeFreeQty,
      },
      joins: [
        {
          table: supplierQuotationItems,
          on: eq(supplierQuotationItems.quotationId, supplierQuotations.id),
          type: 'inner',
        },
      ],
      where: and(
        eq(supplierQuotations.purchaseId, purchaseId),
        inArray(supplierQuotationItems.id, quotationItemIds),
        this.postedToSite(siteId),
        lte(supplierQuotations.validFrom, onDate),
        or(isNull(supplierQuotations.validTo), gte(supplierQuotations.validTo, onDate)),
      ),
    });
  }

  // Counts, per purchase item, the suppliers whose quotation for the purchase quotes it, is posted to the site or its
  // legal entity and is valid on the day
  async countQuotingSuppliersByItem(
    purchaseId: string,
    siteId: string,
    purchaseItemIds: string[],
    onDate: string,
  ): Promise<Map<string, number>> {
    if (purchaseItemIds.length === 0) return new Map();
    const rows = await this.db
      .select({
        purchaseItemId: supplierQuotationItems.purchaseItemId,
        count: sql<number>`count(distinct ${supplierQuotations.supplierId})::int`.mapWith(Number),
      })
      .from(supplierQuotations)
      .innerJoin(supplierQuotationItems, eq(supplierQuotationItems.quotationId, supplierQuotations.id))
      .where(
        and(
          eq(supplierQuotations.purchaseId, purchaseId),
          inArray(supplierQuotationItems.purchaseItemId, purchaseItemIds),
          this.postedToSite(siteId),
          lte(supplierQuotations.validFrom, onDate),
          or(isNull(supplierQuotations.validTo), gte(supplierQuotations.validTo, onDate)),
        ),
      )
      .groupBy(supplierQuotationItems.purchaseItemId);
    return new Map(rows.flatMap((row) => (row.purchaseItemId ? [[row.purchaseItemId, row.count] as const] : [])));
  }

  // Counts the quotations linked to the purchase
  countForPurchase(purchaseId: string): Promise<number> {
    return this.count(eq(supplierQuotations.purchaseId, purchaseId));
  }

  // Inserts quotation lines
  async insertItems(rows: Omit<NewSupplierQuotationItem, 'organizationId'>[]): Promise<void> {
    await this.db.insert(supplierQuotationItems).values(rows);
  }

  // Selects a quotation a purchase requested with its supplier's name and whether it is posted to the site
  private purchaseQuotationSelection(siteId: string) {
    return {
      id: supplierQuotations.id,
      legalEntityId: supplierQuotations.legalEntityId,
      siteId: supplierQuotations.siteId,
      quotationNumber: supplierQuotations.quotationNumber,
      supplierId: supplierQuotations.supplierId,
      supplierName: parties.displayName,
      isPosted: this.postedToSite(siteId),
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
      purchaseItemId: supplierQuotationItems.purchaseItemId,
      inventoryItemId: supplierQuotationItems.inventoryItemId,
      inventoryItemName: inventoryItems.name,
      uomId: supplierQuotationItems.uomId,
      uomSymbol: uom.symbol,
      unitPrice: supplierQuotationItems.unitPrice,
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
    ];
  }

  // Matches a quotation posted to the site or to its whole legal entity
  private postedToSite(siteId: string): SQL {
    return exists(
      this.db
        .select({ one: sql`1` })
        .from(supplierQuotationSites)
        .where(
          and(
            eq(supplierQuotationSites.quotationId, supplierQuotations.id),
            or(eq(supplierQuotationSites.siteId, siteId), isNull(supplierQuotationSites.siteId)),
          ),
        ),
    );
  }

  async findByNumber(supplierId: string, quotationNumber: string): Promise<SupplierQuotation | undefined> {
    return this.model.findFirst({ where: { supplierId, quotationNumber } }) as Promise<SupplierQuotation | undefined>;
  }

  // Returns a quotation's lines with the item's name, the unit's symbol, the supplier's currency and the MRP amount
  async findItems(quotationId: string): Promise<SupplierQuotationItemRow[]> {
    const rows = await this.db
      .select({
        ...getColumns(supplierQuotationItems),
        inventoryItemName: inventoryItems.name,
        uomSymbol: uom.symbol,
        currencyCode: supplierQuotations.currencyCode,
        mrpAmount: inventoryItemMrps.amount,
      })
      .from(supplierQuotationItems)
      .innerJoin(supplierQuotations, eq(supplierQuotations.id, supplierQuotationItems.quotationId))
      .innerJoin(inventoryItems, eq(inventoryItems.id, supplierQuotationItems.inventoryItemId))
      .innerJoin(uom, eq(uom.id, supplierQuotationItems.uomId))
      .leftJoin(inventoryItemMrps, eq(inventoryItemMrps.id, supplierQuotationItems.mrpId))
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
  ): Promise<SupplierQuotationItem | undefined> {
    const [row] = await this.db
      .select()
      .from(supplierQuotationItems)
      .where(
        and(
          eq(supplierQuotationItems.quotationId, quotationId),
          eq(supplierQuotationItems.inventoryItemId, inventoryItemId),
          eq(supplierQuotationItems.uomId, uomId),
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

  async deleteItem(id: string): Promise<void> {
    await this.db.delete(supplierQuotationItems).where(eq(supplierQuotationItems.id, id));
  }

  // The quotation's postings the request can read, each with whether the request can remove it
  async findSites(quotationId: string): Promise<SupplierQuotationSiteRow[]> {
    const rows = await this.db
      .select({
        ...getColumns(supplierQuotationSites),
        canRemove: siteDocumentWithLegalEntityRowsWritableExpression(supplierQuotationSites),
      })
      .from(supplierQuotationSites)
      .where(eq(supplierQuotationSites.quotationId, quotationId))
      .orderBy(asc(supplierQuotationSites.createdAt));
    return rows as SupplierQuotationSiteRow[];
  }

  // The quotation's posting to a site, or to the whole legal entity when the site is empty
  async findSite(quotationId: string, siteId: string | null): Promise<SupplierQuotationSite | undefined> {
    const [row] = await this.db
      .select()
      .from(supplierQuotationSites)
      .where(
        and(
          eq(supplierQuotationSites.quotationId, quotationId),
          siteId ? eq(supplierQuotationSites.siteId, siteId) : isNull(supplierQuotationSites.siteId),
        ),
      )
      .limit(1);
    return row as SupplierQuotationSite | undefined;
  }

  async countSites(quotationId: string): Promise<number> {
    const [row] = await this.db
      .select({ count: sql<number>`count(*)::int`.mapWith(Number) })
      .from(supplierQuotationSites)
      .where(eq(supplierQuotationSites.quotationId, quotationId));
    return row?.count ?? 0;
  }

  async insertSite(data: {
    quotationId: string;
    siteId: string | null;
    ownerSiteId: string | null;
    postedBy: string | null;
  }): Promise<SupplierQuotationSite> {
    const [row] = await this.db.insert(supplierQuotationSites).values(data).returning();
    return row as SupplierQuotationSite;
  }

  async deleteSite(id: string): Promise<void> {
    await this.db.delete(supplierQuotationSites).where(eq(supplierQuotationSites.id, id));
  }

  // Counts the rows each of a quotation's list tabs shows: its lines and the sites it is posted to
  private counts() {
    return {
      itemCount: this.db.$count(supplierQuotationItems, eq(supplierQuotationItems.quotationId, supplierQuotations.id)),
      siteCount: this.db.$count(supplierQuotationSites, eq(supplierQuotationSites.quotationId, supplierQuotations.id)),
    };
  }
}
