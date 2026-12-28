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
  contentUomSymbolOf,
  type InventoryItemMrp,
  inventoryItemMrps,
  inventoryItemSourcingRules,
  mrpRank,
  type NewSupplierItemPrice,
  parties,
  preferredInForce,
  purchaseOrderItems,
  purchaseOrders,
  type SupplierItemPrice,
  type SupplierPriceScale,
  supplierItemLastOrders,
  supplierItemPriceScales,
  supplierItemPrices,
  supplierItems,
  supplierPoEnrollments,
  supplierPriceScalesOf,
  suppliers,
  uom,
} from '@/db/schema';

// A price with its quantity breaks, lowest quantity first
export type PriceWithScales = SupplierItemPrice & { scales: SupplierPriceScale[] };

export type PriceWithScalesRow = PriceWithScales & { contentUomSymbol: string | null };

export type SupplierItemPriceRow = SupplierItemPrice & { mrpAmount: bigint | null };

export type PriceInForceRow = Pick<
  SupplierItemPrice,
  | 'siteId'
  | 'mrpId'
  | 'unitPrice'
  | 'contentUomId'
  | 'contentUnitPrice'
  | 'currencyCode'
  | 'schemeBuyQty'
  | 'schemeFreeQty'
  | 'validFrom'
> & {
  contentUomSymbol: string | null;
  scales: SupplierPriceScale[];
  supplierId: string;
  uomId: string;
  uomSymbol: string;
  mrpRank: number;
};

// What a site last ordered a supplier item at, with the order it was on
export type LastOrderPriceRow = PriceInForceRow & { purchaseOrderId: string; poNumber: string; orderDate: string };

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

export type PriceAtSite = { siteId: string; purchasingOrgId: string; mrpId?: string | null };

export type PriceContext = {
  supplierId: string;
  inventoryItemId: string;
  uomId: string;
  uomSymbol: string;
  uomDecimals: number;
};

export type OrderCurrencies = { currencyCode: string; currencyCodes: string[]; fromOwnSite: boolean };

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
    eq(supplierItemPrices.purchasingOrganizationId, purchasingOrgId),
    or(isNull(supplierItemPrices.siteId), eq(supplierItemPrices.siteId, siteId)),
    mrpId ? or(isNull(supplierItemPrices.mrpId), eq(supplierItemPrices.mrpId, mrpId)) : undefined,
  ) as SQL;
}

// The prices a chart draws: those for the asked MRP (the item's current when none is asked) and those for any MRP
const chartedMrps = (mrpId?: string | null) => sql`${mrpRank(supplierItemPrices, mrpId)} < 2`;

// A site's own price before the one for all sites
const sitePreference = () => sql`${supplierItemPrices.siteId} is null`;

// A price whose validity window takes in the day, today when none is given
function inForceOn(onDate?: string): SQL {
  const day = onDate ? sql`${onDate}::date` : sql`CURRENT_DATE`;
  return and(
    lte(supplierItemPrices.validFrom, day),
    or(isNull(supplierItemPrices.validTo), gte(supplierItemPrices.validTo, day)),
  ) as SQL;
}

// A last order's MRP as the price MRP ranking reads it: an MRP is in the currency its order line is priced in
const lastOrderMrp = {
  supplierItemId: supplierItemLastOrders.supplierItemId,
  currencyCode: purchaseOrderItems.currencyCode,
  mrpId: supplierItemLastOrders.mrpId,
};

export type PriceStartingOnRow = { supplierItemId: string; siteId: string | null; mrpId: string | null };

@Injectable()
export class SupplierItemPricesDomainRepository extends PrimaryBaseRepository<typeof supplierItemPrices> {
  constructor(database: PrimaryDatabaseService) {
    super(database, supplierItemPrices);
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

  // Resolves the price a site pays in a purchasing organization on a date: the named MRP's (the item's current when none
  // is named) before the one for any MRP, then its own before the one for all its sites
  async resolvePrice(
    supplierItemId: string,
    at: PriceAtSite,
    onDate?: string,
  ): Promise<PriceWithScalesRow | undefined> {
    const dateExpr = onDate ? sql`${onDate}::date` : sql`CURRENT_DATE`;
    const [row] = await this.db
      .select(this.withScales())
      .from(supplierItemPrices)
      .where(
        and(
          eq(supplierItemPrices.supplierItemId, supplierItemId),
          paidAt(at),
          sql`${supplierItemPrices.validFrom} <= ${dateExpr}`,
          sql`(${supplierItemPrices.validTo} IS NULL OR ${supplierItemPrices.validTo} >= ${dateExpr})`,
        ),
      )
      .orderBy(mrpRank(supplierItemPrices, at.mrpId), sitePreference(), desc(supplierItemPrices.validFrom))
      .limit(1);
    return row;
  }

  // Every price in force on the day (today when none is given) that the site reads for the suppliers' items of an
  // inventory item in one unit, with the supplier and the unit's symbol, in one read
  findPricesInForceAtSite(
    inventoryItemId: string,
    uomId: string,
    supplierIds: string[],
    at: PriceAtSite,
    onDate?: string,
  ): Promise<PriceInForceRow[]> {
    return this.db
      .select({
        siteId: supplierItemPrices.siteId,
        mrpId: supplierItemPrices.mrpId,
        mrpRank: mrpRank(supplierItemPrices, at.mrpId),
        unitPrice: supplierItemPrices.unitPrice,
        contentUomId: supplierItemPrices.contentUomId,
        contentUnitPrice: supplierItemPrices.contentUnitPrice,
        contentUomSymbol: contentUomSymbolOf(supplierItemPrices.contentUomId),
        currencyCode: supplierItemPrices.currencyCode,
        schemeBuyQty: supplierItemPrices.schemeBuyQty,
        schemeFreeQty: supplierItemPrices.schemeFreeQty,
        scales: supplierPriceScalesOf(supplierItemPrices.id),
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
          inForceOn(onDate),
        ),
      );
  }

  // Names the line a site last ordered a supplier item on in a purchasing organization, at one MRP or at none
  async setLastOrder(order: {
    supplierItemId: string;
    purchasingOrganizationId: string;
    siteId: string;
    mrpId: string | null;
    purchaseOrderItemId: string;
  }): Promise<void> {
    const { purchaseOrderItemId, ...key } = order;
    const [existing] = await this.db
      .select({ id: supplierItemLastOrders.id })
      .from(supplierItemLastOrders)
      .where(
        and(
          eq(supplierItemLastOrders.supplierItemId, key.supplierItemId),
          eq(supplierItemLastOrders.purchasingOrganizationId, key.purchasingOrganizationId),
          eq(supplierItemLastOrders.siteId, key.siteId),
          key.mrpId ? eq(supplierItemLastOrders.mrpId, key.mrpId) : isNull(supplierItemLastOrders.mrpId),
        ),
      )
      .limit(1);
    if (existing) {
      await this.db
        .update(supplierItemLastOrders)
        .set({ purchaseOrderItemId })
        .where(eq(supplierItemLastOrders.id, existing.id));
      return;
    }
    await this.db.insert(supplierItemLastOrders).values(order);
  }

  // What the site last ordered each of the suppliers' items of an inventory item in one unit at, in its purchasing
  // organization, for the MRP asked (the item's current when none is) or at no MRP: the line named there, at the price
  // the supplier quoted it in, with no quantity breaks
  findLastOrderPricesAtSite(
    inventoryItemId: string,
    uomId: string,
    supplierIds: string[],
    at: PriceAtSite,
  ): Promise<LastOrderPriceRow[]> {
    return this.lastOrderPrices(at).where(
      and(
        eq(supplierItems.inventoryItemId, inventoryItemId),
        eq(supplierItems.uomId, uomId),
        inArray(supplierItems.supplierId, supplierIds),
        this.lastOrderedAt(at),
      ),
    );
  }

  // What the site last ordered one supplier item at in its purchasing organization for the MRP asked (the item's
  // current when none is), before one ordered at no MRP, if it has ordered it so
  async findLastOrderPrice(supplierItemId: string, at: PriceAtSite): Promise<LastOrderPriceRow | undefined> {
    const [row] = await this.lastOrderPrices(at)
      .where(and(eq(supplierItems.id, supplierItemId), this.lastOrderedAt(at)))
      .orderBy(mrpRank(lastOrderMrp, at.mrpId))
      .limit(1);
    return row;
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
  async findPriceById(id: string): Promise<PriceWithScalesRow | undefined> {
    const [row] = await this.db
      .select(this.withScales())
      .from(supplierItemPrices)
      .where(eq(supplierItemPrices.id, id))
      .limit(1);
    return row;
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

  // Replaces a price's quantity breaks with the ones given, none when empty
  async setScales(
    price: Pick<SupplierItemPrice, 'id' | 'purchasingOrganizationId' | 'siteId'>,
    scales: SupplierPriceScale[],
  ): Promise<void> {
    await this.db.delete(supplierItemPriceScales).where(eq(supplierItemPriceScales.priceId, price.id));
    if (scales.length === 0) return;
    await this.db.insert(supplierItemPriceScales).values(
      scales.map((scale) => ({
        purchasingOrganizationId: price.purchasingOrganizationId,
        siteId: price.siteId,
        priceId: price.id,
        fromQty: scale.fromQty,
        unitPrice: BigInt(scale.unitPrice),
        contentUnitPrice: scale.contentUnitPrice === null ? null : BigInt(scale.contentUnitPrice),
      })),
    );
  }

  // Deletes a price row by id
  async deletePriceRow(id: string): Promise<void> {
    await this.db.delete(supplierItemPrices).where(eq(supplierItemPrices.id, id));
  }

  // A price's columns with its quantity breaks beside them
  private withScales() {
    return {
      ...getColumns(supplierItemPrices),
      contentUomSymbol: contentUomSymbolOf(supplierItemPrices.contentUomId),
      scales: supplierPriceScalesOf(supplierItemPrices.id),
    };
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
        uomSymbol: uom.symbol,
        uomDecimals: uom.decimals,
      })
      .from(supplierItems)
      .innerJoin(uom, eq(uom.id, supplierItems.uomId))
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
        fromOwnSite: sql<boolean>`${suppliers.supplyingSiteId} is not null`,
      })
      .from(supplierPoEnrollments)
      .innerJoin(suppliers, eq(suppliers.id, supplierPoEnrollments.supplierId))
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
      .selectDistinct({ siteId: inventoryItemSourcingRules.siteId })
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

  // The last orders a site reads: its own in the purchasing organization, for the MRP asked or at no MRP
  private lastOrderedAt(at: PriceAtSite): SQL {
    return and(
      eq(supplierItemLastOrders.purchasingOrganizationId, at.purchasingOrgId),
      eq(supplierItemLastOrders.siteId, at.siteId),
      sql`${mrpRank(lastOrderMrp, at.mrpId)} < 2`,
    ) as SQL;
  }

  // The lines sites last ordered supplier items on, shaped as the prices in force are — the price in the currency the
  // supplier quoted the line in, its scheme, and no quantity breaks — with the order each is on
  private lastOrderPrices(at: PriceAtSite) {
    return this.db
      .select({
        siteId: sql<string | null>`${supplierItemLastOrders.siteId}`,
        mrpId: supplierItemLastOrders.mrpId,
        mrpRank: mrpRank(lastOrderMrp, at.mrpId),
        unitPrice:
          sql<bigint>`coalesce(${purchaseOrderItems.sourceUnitPrice}, ${purchaseOrderItems.unitPrice})`.mapWith(BigInt),
        contentUomId: purchaseOrderItems.contentUomId,
        contentUnitPrice: sql<
          bigint | null
        >`coalesce(${purchaseOrderItems.sourceContentUnitPrice}, ${purchaseOrderItems.contentUnitPrice})`.mapWith(
          BigInt,
        ),
        contentUomSymbol: contentUomSymbolOf(purchaseOrderItems.contentUomId),
        currencyCode: sql<string>`coalesce(${purchaseOrderItems.sourceCurrencyCode}, ${purchaseOrderItems.currencyCode})`,
        schemeBuyQty: purchaseOrderItems.schemeBuyQty,
        schemeFreeQty: purchaseOrderItems.schemeFreeQty,
        scales: sql<SupplierPriceScale[]>`'[]'::jsonb`,
        validFrom: purchaseOrders.orderDate,
        supplierId: supplierItems.supplierId,
        uomId: supplierItems.uomId,
        uomSymbol: uom.symbol,
        purchaseOrderId: purchaseOrders.id,
        poNumber: purchaseOrders.poNumber,
        orderDate: purchaseOrders.orderDate,
      })
      .from(supplierItemLastOrders)
      .innerJoin(supplierItems, eq(supplierItems.id, supplierItemLastOrders.supplierItemId))
      .innerJoin(uom, eq(uom.id, supplierItems.uomId))
      .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.id, supplierItemLastOrders.purchaseOrderItemId))
      .innerJoin(purchaseOrders, eq(purchaseOrders.id, purchaseOrderItems.purchaseOrderId))
      .$dynamic();
  }
}
