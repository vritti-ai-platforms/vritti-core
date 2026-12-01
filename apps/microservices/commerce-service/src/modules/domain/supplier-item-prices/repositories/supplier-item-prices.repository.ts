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
  isNull,
  lte,
  or,
  type SQL,
  sql,
} from '@vritti/api-sdk/drizzle-orm';
import {
  type InventoryItemMrp,
  inventoryItemMrps,
  type NewSupplierItemPrice,
  parties,
  readPurchasingOrgIds,
  type SupplierItemPrice,
  supplierItemPrices,
  supplierItems,
  supplierPurchasingOrgs,
  supplierSiteItems,
  suppliers,
  uom,
} from '@/db/schema';

export type SupplierItemPriceRow = SupplierItemPrice & { mrpAmount: bigint | null };

export type ItemSupplierPriceRow = SupplierItemPriceRow & {
  supplierId: string;
  supplierName: string;
  supplierCode: string;
  uomSymbol: string;
};

export type PriceInForceRow = Pick<
  SupplierItemPrice,
  'unitPrice' | 'currencyCode' | 'schemeBuyQty' | 'schemeFreeQty' | 'validFrom'
> & {
  supplierId: string;
  uomId: string;
  uomSymbol: string;
};

export type ItemPriceAtSiteRow = SupplierItemPrice & {
  supplierId: string;
  supplierName: string;
  supplierCode: string;
  uomId: string;
  uomSymbol: string;
  mrpAmount: bigint | null;
};

export type PriceStratum = { purchasingOrgId: string };

export type PriceAtSite = { siteId: string; purchasingOrgId?: string };

export type PriceContext = { supplierId: string; inventoryItemId: string; uomId: string };

export type OrderCurrencies = { currencyCode: string; currencyCodes: string[] };

// One purchasing organization's prices
function inStratum({ purchasingOrgId }: PriceStratum): SQL {
  return eq(supplierItemPrices.purchasingOrganizationId, purchasingOrgId);
}

// What a site pays: the prices of the named purchasing organization, else of any the workspace reads
function ofPurchasingOrg({ purchasingOrgId }: PriceAtSite): SQL | undefined {
  return purchasingOrgId ? eq(supplierItemPrices.purchasingOrganizationId, purchasingOrgId) : undefined;
}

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

@Injectable()
export class SupplierItemPricesDomainRepository extends PrimaryBaseRepository<typeof supplierItemPrices> {
  constructor(database: PrimaryDatabaseService) {
    super(database, supplierItemPrices);
  }

  // Returns paginated price timeline rows of a supplier item, as the given site reads them when one is given
  findPricesForTable(
    supplierItemId: string,
    reading: PriceAtSite | undefined,
    options: { where?: SQL; orderBy?: SQL[]; limit: number; offset: number },
  ): Promise<{ result: SupplierItemPriceRow[]; count: number }> {
    return this.findAllAndCount<SupplierItemPriceRow>({
      select: { ...getColumns(supplierItemPrices), mrpAmount: inventoryItemMrps.amount },
      joins: [{ table: inventoryItemMrps, on: eq(inventoryItemMrps.id, supplierItemPrices.mrpId) }],
      where: and(
        eq(supplierItemPrices.supplierItemId, supplierItemId),
        reading ? ofPurchasingOrg(reading) : undefined,
        options.where,
      ),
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
      where: and(eq(supplierItems.inventoryItemId, inventoryItemId), ofPurchasingOrg(at), options.where),
      orderBy: options.orderBy?.length ? options.orderBy : [desc(supplierItemPrices.validFrom)],
      limit: options.limit,
      offset: options.offset,
    });
  }

  // A supplier item's price windows overlapping a date range, unpaged, ordered by purchasing organization then start
  // date
  findPriceHistory(supplierItemId: string, where: SQL | undefined): Promise<SupplierItemPrice[]> {
    return this.db
      .select()
      .from(supplierItemPrices)
      .where(and(eq(supplierItemPrices.supplierItemId, supplierItemId), where))
      .orderBy(asc(supplierItemPrices.purchasingOrganizationId), asc(supplierItemPrices.validFrom));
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
      })
      .from(supplierItemPrices)
      .innerJoin(supplierItems, eq(supplierItems.id, supplierItemPrices.supplierItemId))
      .innerJoin(suppliers, eq(suppliers.id, supplierItems.supplierId))
      .innerJoin(parties, eq(parties.id, suppliers.partyId))
      .innerJoin(uom, eq(uom.id, supplierItems.uomId))
      .leftJoin(inventoryItemMrps, eq(inventoryItemMrps.id, supplierItemPrices.mrpId))
      .where(and(eq(supplierItems.inventoryItemId, inventoryItemId), ofPurchasingOrg(at), where))
      .orderBy(asc(parties.displayName), asc(supplierItemPrices.supplierItemId), asc(supplierItemPrices.validFrom));
    return rows as ItemPriceAtSiteRow[];
  }

  // The supplier items set up as preferred for an inventory item at a site
  async findPreferredSupplierItemIdsAtSite(inventoryItemId: string, siteId: string): Promise<string[]> {
    const rows = await this.db
      .select({ supplierItemId: supplierSiteItems.supplierItemId })
      .from(supplierSiteItems)
      .where(
        and(
          eq(supplierSiteItems.inventoryItemId, inventoryItemId),
          eq(supplierSiteItems.siteId, siteId),
          eq(supplierSiteItems.isPreferred, true),
        ),
      );
    return rows.map((row) => row.supplierItemId);
  }

  // Resolves the price a site pays on a date: its purchasing organization's in force (its standard one first)
  async resolvePrice(supplierItemId: string, at: PriceAtSite, onDate?: string): Promise<SupplierItemPrice | undefined> {
    const dateExpr = onDate ? sql`${onDate}::date` : sql`CURRENT_DATE`;
    const [row] = await this.db
      .select()
      .from(supplierItemPrices)
      .where(
        and(
          eq(supplierItemPrices.supplierItemId, supplierItemId),
          ofPurchasingOrg(at),
          sql`${supplierItemPrices.validFrom} <= ${dateExpr}`,
          sql`(${supplierItemPrices.validTo} IS NULL OR ${supplierItemPrices.validTo} >= ${dateExpr})`,
        ),
      )
      .orderBy(purchasingOrgPreference(), desc(supplierItemPrices.validFrom))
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
          ofPurchasingOrg(at),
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
  // when the supplier is not extended to it
  async findOrderCurrencies(supplierId: string, purchasingOrgId: string): Promise<OrderCurrencies | undefined> {
    const [row] = await this.db
      .select({
        currencyCode: supplierPurchasingOrgs.currencyCode,
        currencyCodes: supplierPurchasingOrgs.currencyCodes,
      })
      .from(supplierPurchasingOrgs)
      .where(
        and(
          eq(supplierPurchasingOrgs.supplierId, supplierId),
          eq(supplierPurchasingOrgs.purchasingOrganizationId, purchasingOrgId),
        ),
      )
      .limit(1);
    return row;
  }

  async findMrp(mrpId: string): Promise<InventoryItemMrp | undefined> {
    const [row] = await this.db.select().from(inventoryItemMrps).where(eq(inventoryItemMrps.id, mrpId)).limit(1);
    return row as InventoryItemMrp | undefined;
  }

  // The sites a supplier item is set up at — a price can only be added where the item is carried
  async findCarriedSiteIds(supplierItemId: string): Promise<string[]> {
    const rows = await this.db
      .select({ siteId: supplierSiteItems.siteId })
      .from(supplierSiteItems)
      .where(eq(supplierSiteItems.supplierItemId, supplierItemId));
    return rows.map((row) => row.siteId);
  }
}
