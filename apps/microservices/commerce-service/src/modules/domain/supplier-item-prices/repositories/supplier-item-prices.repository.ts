import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import {
  and,
  asc,
  desc,
  eq,
  getColumns,
  gte,
  inArray,
  isNotNull,
  isNull,
  lte,
  or,
  type SQL,
  sql,
} from '@vritti/api-sdk/drizzle-orm';
import {
  type InventoryItemMrp,
  inventoryItemMrps,
  inventoryItemSourcingRules,
  inventoryItems,
  mrpRank,
  type NewSupplierItemPrice,
  parties,
  preferredInForce,
  readPurchasingOrgIds,
  type SupplierItemPrice,
  supplierItemPrices,
  supplierItems,
  supplierPoEnrollments,
  suppliers,
  uom,
} from '@/db/schema';

export type SupplierItemPriceRow = SupplierItemPrice & { mrpAmount: bigint | null };

export type SupplierPriceRow = SupplierItemPriceRow & {
  inventoryItemId: string;
  inventoryItemName: string;
  uomId: string;
  uomSymbol: string;
};

export type ItemSupplierPriceRow = SupplierItemPriceRow & {
  supplierId: string;
  supplierName: string;
  supplierCode: string;
  uomSymbol: string;
};

export type PriceInForceRow = Pick<
  SupplierItemPrice,
  'siteId' | 'mrpId' | 'unitPrice' | 'currencyCode' | 'schemeBuyQty' | 'schemeFreeQty' | 'validFrom'
> & {
  supplierId: string;
  uomId: string;
  uomSymbol: string;
  mrpRank: number;
};

export type RankedPrice = SupplierItemPrice & { mrpRank: number };

export type ItemPriceAtSiteRow = RankedPrice & {
  supplierId: string;
  supplierName: string;
  supplierCode: string;
  uomId: string;
  uomSymbol: string;
  mrpAmount: bigint | null;
};

export type PriceScope = { purchasingOrgId: string; siteId: string | null };

export type PriceStratum = PriceScope & { mrpId: string | null };

export type PriceAtSite = { siteId: string; purchasingOrgId?: string; mrpId?: string | null };

export type PriceContext = { supplierId: string; inventoryItemId: string; uomId: string };

export type OrderCurrencies = { currencyCode: string; currencyCodes: string[] };

// One purchasing organization's prices for all its sites or for one site, for one MRP or for any
function inStratum({ purchasingOrgId, siteId, mrpId }: PriceStratum): SQL {
  return and(
    eq(supplierItemPrices.purchasingOrganizationId, purchasingOrgId),
    siteId ? eq(supplierItemPrices.siteId, siteId) : isNull(supplierItemPrices.siteId),
    mrpId ? eq(supplierItemPrices.mrpId, mrpId) : isNull(supplierItemPrices.mrpId),
  ) as SQL;
}

// What a site pays: the prices for all sites and its own, of the named purchasing organization, else of any the
// workspace reads; for a named MRP, only that MRP's prices and those for any MRP
function paidAt({ siteId, purchasingOrgId, mrpId }: PriceAtSite): SQL {
  return and(
    purchasingOrgId ? eq(supplierItemPrices.purchasingOrganizationId, purchasingOrgId) : undefined,
    or(isNull(supplierItemPrices.siteId), eq(supplierItemPrices.siteId, siteId)),
    mrpId ? or(isNull(supplierItemPrices.mrpId), eq(supplierItemPrices.mrpId, mrpId)) : undefined,
  ) as SQL;
}

// The prices a chart draws: those for the asked MRP (the item's current when none is asked) and those for any MRP
const chartedMrps = (mrpId?: string | null) => sql`${mrpRank(supplierItemPrices, mrpId)} < 2`;

// A site's own price before the one for all sites
const sitePreference = () => sql`${supplierItemPrices.siteId} is null`;

// The purchasing organizations a site reads in order, its standard one first
const purchasingOrgPreference = () =>
  sql`array_position(${readPurchasingOrgIds()}, ${supplierItemPrices.purchasingOrganizationId}) nulls last`;

// A price whose validity window takes in today
function inForceToday(): SQL {
  return and(
    lte(supplierItemPrices.validFrom, sql`CURRENT_DATE`),
    or(isNull(supplierItemPrices.validTo), gte(supplierItemPrices.validTo, sql`CURRENT_DATE`)),
  ) as SQL;
}

export type PriceStartingOnRow = { supplierItemId: string; siteId: string | null; mrpId: string | null };

@Injectable()
export class SupplierItemPricesDomainRepository extends PrimaryBaseRepository<typeof supplierItemPrices> {
  constructor(database: PrimaryDatabaseService) {
    super(database, supplierItemPrices);
  }

  // Returns paginated price rows of a supplier's items with each item's name and unit
  findPricesForTable(
    supplierId: string,
    options: { where?: SQL; orderBy?: SQL[]; limit: number; offset: number },
  ): Promise<{ result: SupplierPriceRow[]; count: number }> {
    return this.findAllAndCount<SupplierPriceRow>({
      select: {
        ...getColumns(supplierItemPrices),
        mrpAmount: inventoryItemMrps.amount,
        inventoryItemId: supplierItems.inventoryItemId,
        inventoryItemName: inventoryItems.name,
        uomId: supplierItems.uomId,
        uomSymbol: uom.symbol,
      },
      joins: [
        { table: supplierItems, on: eq(supplierItems.id, supplierItemPrices.supplierItemId), type: 'inner' },
        { table: inventoryItems, on: eq(inventoryItems.id, supplierItems.inventoryItemId), type: 'inner' },
        { table: uom, on: eq(uom.id, supplierItems.uomId), type: 'inner' },
        { table: inventoryItemMrps, on: eq(inventoryItemMrps.id, supplierItemPrices.mrpId) },
      ],
      where: and(eq(supplierItems.supplierId, supplierId), options.where),
      orderBy: options.orderBy?.length ? options.orderBy : [desc(supplierItemPrices.validFrom)],
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Returns paginated price rows of every supplier for an inventory item at one site, with the supplier and the unit
  // each quotes in
  findItemPricesAtSiteForTable(
    inventoryItemId: string,
    at: PriceAtSite,
    options: { where?: SQL; orderBy?: SQL[]; limit: number; offset: number },
  ): Promise<{ result: ItemSupplierPriceRow[]; count: number }> {
    return this.findAllAndCount<ItemSupplierPriceRow>({
      select: {
        ...getColumns(supplierItemPrices),
        mrpAmount: inventoryItemMrps.amount,
        supplierId: supplierItems.supplierId,
        supplierName: parties.displayName,
        supplierCode: suppliers.code,
        uomSymbol: uom.symbol,
      },
      joins: [
        { table: supplierItems, on: eq(supplierItems.id, supplierItemPrices.supplierItemId), type: 'inner' },
        { table: suppliers, on: eq(suppliers.id, supplierItems.supplierId), type: 'inner' },
        { table: parties, on: eq(parties.id, suppliers.partyId), type: 'inner' },
        { table: uom, on: eq(uom.id, supplierItems.uomId), type: 'inner' },
        { table: inventoryItemMrps, on: eq(inventoryItemMrps.id, supplierItemPrices.mrpId) },
      ],
      where: and(eq(supplierItems.inventoryItemId, inventoryItemId), paidAt(at), options.where),
      orderBy: options.orderBy?.length ? options.orderBy : [desc(supplierItemPrices.validFrom)],
      limit: options.limit,
      offset: options.offset,
    });
  }

  // A supplier item's price windows overlapping a date range for the asked MRP and for any MRP, each with how well it
  // fits the MRP, unpaged, ordered by purchasing organization, then site (all sites first), then start date
  async findPriceHistory(
    supplierItemId: string,
    where: SQL | undefined,
    mrpId?: string | null,
  ): Promise<RankedPrice[]> {
    const rows = await this.db
      .select({ ...getColumns(supplierItemPrices), mrpRank: mrpRank(supplierItemPrices, mrpId) })
      .from(supplierItemPrices)
      .where(and(eq(supplierItemPrices.supplierItemId, supplierItemId), chartedMrps(mrpId), where))
      .orderBy(
        asc(supplierItemPrices.purchasingOrganizationId),
        sql`${supplierItemPrices.siteId} nulls first`,
        asc(supplierItemPrices.validFrom),
      );
    return rows as RankedPrice[];
  }

  // Every supplier's price rows for an inventory item in the site's purchasing organization, with the supplier and the
  // unit each quotes in, ordered per supplier item then by start date
  async findItemPriceHistoryAtSite(
    inventoryItemId: string,
    at: PriceAtSite,
    where: SQL | undefined,
  ): Promise<ItemPriceAtSiteRow[]> {
    const rows = await this.db
      .select({
        ...getColumns(supplierItemPrices),
        supplierId: supplierItems.supplierId,
        supplierName: parties.displayName,
        supplierCode: suppliers.code,
        uomId: supplierItems.uomId,
        uomSymbol: uom.symbol,
        mrpAmount: inventoryItemMrps.amount,
        mrpRank: mrpRank(supplierItemPrices),
      })
      .from(supplierItemPrices)
      .innerJoin(supplierItems, eq(supplierItems.id, supplierItemPrices.supplierItemId))
      .innerJoin(suppliers, eq(suppliers.id, supplierItems.supplierId))
      .innerJoin(parties, eq(parties.id, suppliers.partyId))
      .innerJoin(uom, eq(uom.id, supplierItems.uomId))
      .leftJoin(inventoryItemMrps, eq(inventoryItemMrps.id, supplierItemPrices.mrpId))
      .where(and(eq(supplierItems.inventoryItemId, inventoryItemId), paidAt(at), chartedMrps(), where))
      .orderBy(asc(parties.displayName), asc(supplierItemPrices.supplierItemId), asc(supplierItemPrices.validFrom));
    return rows as ItemPriceAtSiteRow[];
  }

  // The supplier items of the supplier preferred for an inventory item at a site by a sourcing rule in force today, in
  // every unit it sells the item in
  async findPreferredSupplierItemIdsAtSite(inventoryItemId: string, siteId: string): Promise<string[]> {
    const rows = await this.db
      .select({ supplierItemId: supplierItems.id })
      .from(inventoryItemSourcingRules)
      .innerJoin(
        supplierItems,
        and(
          eq(supplierItems.supplierId, inventoryItemSourcingRules.supplierId),
          eq(supplierItems.inventoryItemId, inventoryItemSourcingRules.inventoryItemId),
        ),
      )
      .where(
        and(
          eq(inventoryItemSourcingRules.inventoryItemId, inventoryItemId),
          eq(inventoryItemSourcingRules.siteId, siteId),
          preferredInForce(),
        ),
      );
    return rows.map((row) => row.supplierItemId);
  }

  // Resolves the price a site pays on a date: the named MRP's (the item's current when none is named) before the one for
  // any MRP, then its own before the one for all sites of its purchasing organization (its standard one first)
  async resolvePrice(supplierItemId: string, at: PriceAtSite, onDate?: string): Promise<SupplierItemPrice | undefined> {
    const dateExpr = onDate ? sql`${onDate}::date` : sql`CURRENT_DATE`;
    const [row] = await this.db
      .select()
      .from(supplierItemPrices)
      .where(
        and(
          eq(supplierItemPrices.supplierItemId, supplierItemId),
          paidAt(at),
          sql`${supplierItemPrices.validFrom} <= ${dateExpr}`,
          sql`(${supplierItemPrices.validTo} IS NULL OR ${supplierItemPrices.validTo} >= ${dateExpr})`,
        ),
      )
      .orderBy(
        mrpRank(supplierItemPrices, at.mrpId),
        sitePreference(),
        purchasingOrgPreference(),
        desc(supplierItemPrices.validFrom),
      )
      .limit(1);
    return row as SupplierItemPrice | undefined;
  }

  // Every price in force today that the site reads for the suppliers' items of an inventory item in one unit, with the
  // supplier and the unit's symbol, in one read
  findPricesInForceAtSite(
    inventoryItemId: string,
    uomId: string,
    supplierIds: string[],
    at: PriceAtSite,
  ): Promise<PriceInForceRow[]> {
    return this.db
      .select({
        siteId: supplierItemPrices.siteId,
        mrpId: supplierItemPrices.mrpId,
        mrpRank: mrpRank(supplierItemPrices, at.mrpId),
        unitPrice: supplierItemPrices.unitPrice,
        currencyCode: supplierItemPrices.currencyCode,
        schemeBuyQty: supplierItemPrices.schemeBuyQty,
        schemeFreeQty: supplierItemPrices.schemeFreeQty,
        validFrom: supplierItemPrices.validFrom,
        supplierId: supplierItems.supplierId,
        uomId: supplierItems.uomId,
        uomSymbol: uom.symbol,
      })
      .from(supplierItemPrices)
      .innerJoin(supplierItems, eq(supplierItems.id, supplierItemPrices.supplierItemId))
      .innerJoin(uom, eq(uom.id, supplierItems.uomId))
      .where(
        and(
          eq(supplierItems.inventoryItemId, inventoryItemId),
          eq(supplierItems.uomId, uomId),
          inArray(supplierItems.supplierId, supplierIds),
          paidAt(at),
          inForceToday(),
        ),
      );
  }

  // Returns true when the stratum has a row starting on or after the date
  async hasPriceOnOrAfter(supplierItemId: string, stratum: PriceStratum, validFrom: string): Promise<boolean> {
    return this.priceExists(
      and(
        eq(supplierItemPrices.supplierItemId, supplierItemId),
        inStratum(stratum),
        sql`${supplierItemPrices.validFrom} >= ${validFrom}::date`,
      ) as SQL,
    );
  }

  // Returns true when the stratum has a row starting on the given date
  async hasPriceStartingOn(supplierItemId: string, stratum: PriceStratum, validFrom: string): Promise<boolean> {
    return this.priceExists(
      and(
        eq(supplierItemPrices.supplierItemId, supplierItemId),
        inStratum(stratum),
        sql`${supplierItemPrices.validFrom} = ${validFrom}::date`,
      ) as SQL,
    );
  }

  // Returns the price and currency of the stratum's row in force on the given date
  async findPriceCovering(
    supplierItemId: string,
    stratum: PriceStratum,
    date: string,
  ): Promise<{ unitPrice: bigint; currencyCode: string } | undefined> {
    const [row] = await this.db
      .select({ unitPrice: supplierItemPrices.unitPrice, currencyCode: supplierItemPrices.currencyCode })
      .from(supplierItemPrices)
      .where(
        and(
          eq(supplierItemPrices.supplierItemId, supplierItemId),
          inStratum(stratum),
          lte(supplierItemPrices.validFrom, date),
          or(isNull(supplierItemPrices.validTo), gte(supplierItemPrices.validTo, date)),
        ),
      )
      .limit(1);
    return row;
  }

  // Ends the stratum's row in force on the given date the day before it
  async closePriceCovering(supplierItemId: string, stratum: PriceStratum, newValidFrom: string): Promise<void> {
    await this.db
      .update(supplierItemPrices)
      .set({ validTo: sql`${newValidFrom}::date - 1` })
      .where(
        and(
          eq(supplierItemPrices.supplierItemId, supplierItemId),
          inStratum(stratum),
          sql`${supplierItemPrices.validFrom} < ${newValidFrom}::date`,
          sql`(${supplierItemPrices.validTo} IS NULL OR ${supplierItemPrices.validTo} >= ${newValidFrom}::date)`,
        ),
      );
  }

  // Closes the stratum's open-ended row to the day before the new price takes effect
  async closeOpenPrice(supplierItemId: string, stratum: PriceStratum, newValidFrom: string): Promise<void> {
    await this.db
      .update(supplierItemPrices)
      .set({ validTo: sql`${newValidFrom}::date - 1` })
      .where(
        and(
          eq(supplierItemPrices.supplierItemId, supplierItemId),
          inStratum(stratum),
          sql`${supplierItemPrices.validTo} IS NULL`,
          sql`${supplierItemPrices.validFrom} < ${newValidFrom}::date`,
        ),
      );
  }

  // Loads a single price row by id
  async findPriceById(id: string): Promise<SupplierItemPrice | undefined> {
    const [row] = await this.db.select().from(supplierItemPrices).where(eq(supplierItemPrices.id, id)).limit(1);
    return row as SupplierItemPrice | undefined;
  }

  // Returns the stratum's row that was delimited to exactly the day before the given validity start
  async findContiguousPreviousPrice(
    supplierItemId: string,
    stratum: PriceStratum,
    validFrom: string,
  ): Promise<SupplierItemPrice | undefined> {
    const [row] = await this.db
      .select()
      .from(supplierItemPrices)
      .where(
        and(
          eq(supplierItemPrices.supplierItemId, supplierItemId),
          inStratum(stratum),
          sql`${supplierItemPrices.validTo} = ${validFrom}::date - 1`,
        ),
      )
      .limit(1);
    return row as SupplierItemPrice | undefined;
  }

  // Updates a price row by id
  async updatePriceRow(id: string, data: Partial<NewSupplierItemPrice>): Promise<void> {
    await this.db.update(supplierItemPrices).set(data).where(eq(supplierItemPrices.id, id));
  }

  // Deletes a price row by id
  async deletePriceRow(id: string): Promise<void> {
    await this.db.delete(supplierItemPrices).where(eq(supplierItemPrices.id, id));
  }

  // Returns true when a price row exists matching the condition
  private async priceExists(where: SQL): Promise<boolean> {
    const [row] = await this.db.select({ one: sql`1` }).from(supplierItemPrices).where(where).limit(1);
    return Boolean(row);
  }

  // Returns the price rows a quotation posted
  async findPricesByQuotation(quotationId: string): Promise<SupplierItemPrice[]> {
    const rows = await this.db.select().from(supplierItemPrices).where(eq(supplierItemPrices.quotationId, quotationId));
    return rows as SupplierItemPrice[];
  }

  // Returns the purchasing organization's prices of the supplier items starting on the date, with their site and MRP
  findPricesStartingOn(
    purchasingOrgId: string,
    supplierItemIds: string[],
    validFrom: string,
  ): Promise<PriceStartingOnRow[]> {
    if (supplierItemIds.length === 0) return Promise.resolve([]);
    return this.db
      .select({
        supplierItemId: supplierItemPrices.supplierItemId,
        siteId: supplierItemPrices.siteId,
        mrpId: supplierItemPrices.mrpId,
      })
      .from(supplierItemPrices)
      .where(
        and(
          eq(supplierItemPrices.purchasingOrganizationId, purchasingOrgId),
          inArray(supplierItemPrices.supplierItemId, supplierItemIds),
          sql`${supplierItemPrices.validFrom} = ${validFrom}::date`,
        ),
      );
  }

  // Returns the sites a quotation's prices are for, none when they are for every site
  async findQuotationSiteIds(quotationId: string): Promise<string[]> {
    const rows = await this.db
      .selectDistinct({ siteId: supplierItemPrices.siteId })
      .from(supplierItemPrices)
      .where(and(eq(supplierItemPrices.quotationId, quotationId), isNotNull(supplierItemPrices.siteId)));
    return rows.flatMap((row) => (row.siteId ? [row.siteId] : []));
  }

  // Returns the stratum's earliest row starting after the given date
  async findNextPrice(
    supplierItemId: string,
    stratum: PriceStratum,
    validFrom: string,
  ): Promise<SupplierItemPrice | undefined> {
    const [row] = await this.db
      .select()
      .from(supplierItemPrices)
      .where(
        and(
          eq(supplierItemPrices.supplierItemId, supplierItemId),
          inStratum(stratum),
          sql`${supplierItemPrices.validFrom} > ${validFrom}::date`,
        ),
      )
      .orderBy(asc(supplierItemPrices.validFrom))
      .limit(1);
    return row as SupplierItemPrice | undefined;
  }

  // Returns true when the stratum has a later-starting row
  async hasLaterPrice(supplierItemId: string, stratum: PriceStratum, validFrom: string): Promise<boolean> {
    return this.priceExists(
      and(
        eq(supplierItemPrices.supplierItemId, supplierItemId),
        inStratum(stratum),
        sql`${supplierItemPrices.validFrom} > ${validFrom}::date`,
      ) as SQL,
    );
  }

  // Returns the supplier, inventory item and unit of a supplier item
  async findPriceContext(supplierItemId: string): Promise<PriceContext | undefined> {
    const [row] = await this.db
      .select({
        supplierId: supplierItems.supplierId,
        inventoryItemId: supplierItems.inventoryItemId,
        uomId: supplierItems.uomId,
      })
      .from(supplierItems)
      .where(eq(supplierItems.id, supplierItemId))
      .limit(1);
    return row;
  }

  // Returns the order currency and every currency a purchasing organization orders from a supplier in, or undefined
  // when the supplier is not enrolled in it
  async findOrderCurrencies(supplierId: string, purchasingOrgId: string): Promise<OrderCurrencies | undefined> {
    const [row] = await this.db
      .select({
        currencyCode: supplierPoEnrollments.currencyCode,
        currencyCodes: supplierPoEnrollments.currencyCodes,
      })
      .from(supplierPoEnrollments)
      .where(
        and(
          eq(supplierPoEnrollments.supplierId, supplierId),
          eq(supplierPoEnrollments.purchasingOrganizationId, purchasingOrgId),
        ),
      )
      .limit(1);
    return row;
  }

  async findMrp(mrpId: string): Promise<InventoryItemMrp | undefined> {
    const [row] = await this.db.select().from(inventoryItemMrps).where(eq(inventoryItemMrps.id, mrpId)).limit(1);
    return row as InventoryItemMrp | undefined;
  }

  // The sites with a sourcing rule for a supplier item's supplier and item — a price can only be added where the item
  // is carried
  async findCarriedSiteIds(supplierItemId: string): Promise<string[]> {
    const rows = await this.db
      .select({ siteId: inventoryItemSourcingRules.siteId })
      .from(inventoryItemSourcingRules)
      .innerJoin(
        supplierItems,
        and(
          eq(supplierItems.supplierId, inventoryItemSourcingRules.supplierId),
          eq(supplierItems.inventoryItemId, inventoryItemSourcingRules.inventoryItemId),
        ),
      )
      .where(eq(supplierItems.id, supplierItemId));
    return rows.map((row) => row.siteId);
  }
}
