import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService, type RepositoryJoin } from '@vritti/api-sdk/database';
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
  ne,
  not,
  or,
  type SQL,
  sql,
} from '@vritti/api-sdk/drizzle-orm';
import { type AnyPgColumn, alias, type PgTable, QueryBuilder } from '@vritti/api-sdk/drizzle-pg-core';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import {
  type FindForSelectConfig,
  type SelectAdditionalDefinitions,
  type SelectQueryResultOf,
} from '@vritti/api-sdk/select';
import {
  categories,
  currentPurchasingOrgId,
  currentSiteId,
  goodsReceiptItems,
  inventoryItemSites,
  inventoryItems,
  mrpRank,
  type NewSupplierItem,
  type NewSupplierItemPurchasingOrg,
  type NewSupplierSourceListEntry,
  parties,
  purchaseOrderItems,
  purchaseOrders,
  quotationSupplierId,
  readPurchasingOrgIds,
  rowIsReferenced,
  type Supplier,
  type SupplierItem,
  type SupplierItemPurchasingOrg,
  type SupplierSourceListEntry,
  siteRequiresSupplierItems,
  sourceListInForce,
  supplierItemPrices,
  supplierItemPurchasingOrgs,
  supplierItems,
  supplierPoEnrollmentField,
  supplierPoEnrollments,
  supplierSourceList,
  suppliers,
  unitQuotable,
  uom,
} from '@/db/schema';
import type { SupplierSiteItemTermsRow } from '../dto/entity/supplier-site-item-terms.dto';

// A site id as a typed SQL parameter: the named site, the request's site when undefined, none for null (LE and ORG views)
function siteParam(siteId: string | null | undefined): SQL {
  return siteId === null ? sql`NULL::uuid` : sql`${siteId ?? currentSiteId()}::uuid`;
}

interface PriceLookup<T> {
  map?: (value: unknown) => T;
  asOf?: string | null;
  currency?: string | null;
}

const priceRows = alias(supplierItemPrices, 'price_rows');

type PriceColumn = 'unitPrice' | 'currencyCode' | 'schemeBuyQty' | 'schemeFreeQty';

// The purchasing org a workspace buys for: a purchasing org's own, else the first a site or LE reads (a site's standard)
const workspacePurchasingOrgId = () => sql`coalesce(${currentPurchasingOrgId()}, (${readPurchasingOrgIds()})[1])`;

// The purchasing org a joined source list entry buys through, else the workspace's
const siteItemPurchasingOrgId = () =>
  sql`coalesce(${supplierSourceList.purchasingOrganizationId}, ${workspacePurchasingOrgId()})`;

// One of the supplier item's own values in a purchasing org row: the site's own row when a site is given, else the row
// for every site
function purchasingOrgValueSql(column: AnyPgColumn, purchasingOrgId: SQL, siteId: SQL | null): SQL {
  return sql`(${new QueryBuilder()
    .select({ value: column })
    .from(supplierItemPurchasingOrgs)
    .where(
      and(
        eq(supplierItemPurchasingOrgs.supplierItemId, supplierItems.id),
        sql`${supplierItemPurchasingOrgs.purchasingOrganizationId} = ${purchasingOrgId}`,
        siteId ? sql`${supplierItemPurchasingOrgs.siteId} = ${siteId}` : isNull(supplierItemPurchasingOrgs.siteId),
      ),
    )})`;
}

// One of the supplier item's values in a purchasing org, field by field: the site's own, else the one for every site of
// the purchasing org, else the organization default
function inForceSql<T>(column: AnyPgColumn, orgDefault: AnyPgColumn, purchasingOrgId: SQL, siteId?: SQL): SQL<T> {
  const everySite = purchasingOrgValueSql(column, purchasingOrgId, null);
  return siteId
    ? sql<T>`coalesce(${purchasingOrgValueSql(column, purchasingOrgId, siteId)}, ${everySite}, ${orgDefault})`
    : sql<T>`coalesce(${everySite}, ${orgDefault})`;
}

// The supplier item's lead time and minimum order in a purchasing org, at a site when given: the site's own, else the
// purchasing org's for every site, else the organization's default
export function itemTermsInForce(purchasingOrgId: SQL, siteId?: SQL) {
  return {
    leadTimeDays: inForceSql<number>(
      supplierItemPurchasingOrgs.leadTimeDays,
      supplierItems.defaultLeadTimeDays,
      purchasingOrgId,
      siteId,
    ).mapWith(Number),
    minOrderQuantity: inForceSql<number | null>(
      supplierItemPurchasingOrgs.minOrderQuantity,
      supplierItems.minOrderQuantity,
      purchasingOrgId,
      siteId,
    ).mapWith((value: unknown) => (value == null ? null : Number(value))),
  };
}

// Correlated scalar subquery reading one column of the price row in force that a site pays in a purchasing org: its own,
// else the one for all sites (only that one when there is no site)
function currentPriceColumnSql<T>(
  column: PriceColumn,
  purchasingOrgId: SQL,
  siteId: SQL,
  { map, asOf, currency }: PriceLookup<T> = {},
): SQL<T | null> {
  const day = asOf ? sql`${asOf}::date` : sql`CURRENT_DATE`;
  const row = new QueryBuilder()
    .select({ value: priceRows[column] })
    .from(priceRows)
    .where(
      and(
        eq(priceRows.supplierItemId, supplierItems.id),
        sql`${priceRows.purchasingOrganizationId} = ${purchasingOrgId}`,
        sql`(${priceRows.siteId} is null or ${priceRows.siteId} = ${siteId})`,
        lte(priceRows.validFrom, day),
        or(isNull(priceRows.validTo), gte(priceRows.validTo, day)),
        currency ? eq(priceRows.currencyCode, currency) : undefined,
      ),
    )
    .orderBy(mrpRank(priceRows), sql`${priceRows.siteId} is null`, desc(priceRows.validFrom))
    .limit(1);
  const expr = sql<T | null>`(${row})`;
  return map ? expr.mapWith((value: unknown) => (value == null ? null : map(value))) : expr;
}

function currentPriceSql(purchasingOrgId: SQL, siteId: SQL): SQL<bigint | null> {
  return currentPriceColumnSql('unitPrice', purchasingOrgId, siteId, { map: (value) => BigInt(value as string) });
}

// A site's source list entry (joined supplier_source_list row), and the lead time, minimum order and price in force today
// in the purchasing org it buys through, the site's own price before the one for all sites
function siteItemTermsSelect() {
  const purchasingOrgId = siteItemPurchasingOrgId();
  const siteId = sql`${supplierSourceList.siteId}`;
  const inForce = itemTermsInForce(purchasingOrgId, siteId);
  return {
    supplierSiteItemId: supplierSourceList.id,
    siteIsPreferred: supplierSourceList.isPreferred,
    siteIsBlocked: supplierSourceList.isBlocked,
    siteValidFrom: supplierSourceList.validFrom,
    siteValidTo: supplierSourceList.validTo,
    inForceLeadTimeDays: inForce.leadTimeDays,
    inForceMinOrderQuantity: inForce.minOrderQuantity,
    currentUnitPrice: currentPriceSql(purchasingOrgId, siteId),
    currentCurrencyCode: currentPriceColumnSql<string>('currencyCode', purchasingOrgId, siteId),
    currentSchemeBuyQty: currentPriceColumnSql('schemeBuyQty', purchasingOrgId, siteId, {
      map: (value) => Number(value),
    }),
    currentSchemeFreeQty: currentPriceColumnSql('schemeFreeQty', purchasingOrgId, siteId, {
      map: (value) => Number(value),
    }),
  };
}

// Joins the supplier item's supplier_source_list row at one site
function siteItemJoin(siteId: string | null | undefined): SQL {
  return and(
    eq(supplierSourceList.supplierItemId, supplierItems.id),
    sql`${supplierSourceList.siteId} = ${siteParam(siteId)}`,
  ) as SQL;
}

export type SupplierItemTableRow = SupplierItem & {
  inventoryItemName: string;
  uomSymbol: string;
  siteCount: number;
  preferredSiteCount: number;
};

export type SupplierSiteItemTableRow = SupplierItem &
  SupplierSiteItemTermsRow & { inventoryItemName: string; uomSymbol: string };

// The supplier's default and accepted currencies come along: an item's prices may be in any of them
type SupplierCurrencies = { supplierCurrencyCode: string; supplierCurrencyCodes: string[] };

// The item's price history, which decides whether it can be deleted and whether its unit can change
type PriceUsage = { priceCount: number; pricedPurchasingOrgCount: number };

export type SupplierItemDetailRow = SupplierItemTableRow & { supplierCode: string | null } & SupplierCurrencies &
  PriceUsage;

export type SupplierSiteItemDetailRow = SupplierSiteItemTableRow & {
  supplierCode: string | null;
} & SupplierCurrencies &
  PriceUsage;

export type SupplierItemCounts = { siteItemCount: number; priceCount: number };

export type SourceListEntryRow = { inventoryItemId: string; uomId: string; isBlocked: boolean };

export type SourceListTableRow = SupplierSourceListEntry & {
  inventoryItemName: string;
  uomSymbol: string;
  leadTimeDays: number;
  minOrderQuantity: number | null;
  supplierItemsRequired: boolean | null;
  siteSupplierItemsRequired: boolean;
};

export type InventoryItemSupplierRow = SupplierItem &
  SupplierSiteItemTermsRow & { supplierName: string; supplierCode: string; uomSymbol: string; siteCount: number };

// How many price rows a supplier item has, and in how many purchasing orgs
function priceUsageSql() {
  return {
    priceCount: sql<number>`(
      SELECT count(*)::int FROM ${supplierItemPrices} p WHERE p.supplier_item_id = ${supplierItems.id}
    )`.mapWith(Number),
    pricedPurchasingOrgCount: sql<number>`(
      SELECT count(DISTINCT p.purchasing_organization_id)::int FROM ${supplierItemPrices} p
      WHERE p.supplier_item_id = ${supplierItems.id}
    )`.mapWith(Number),
  };
}

// Number of sites a supplier item is set up at
function siteItemCountSql(): SQL<number> {
  return sql<number>`(
    SELECT count(*)::int FROM ${supplierSourceList} ssi WHERE ssi.supplier_item_id = ${supplierItems.id}
  )`.mapWith(Number);
}

function preferredSiteCountSql(): SQL<number> {
  return sql<number>`(
    SELECT count(*)::int FROM ${supplierSourceList} ssi
    WHERE ssi.supplier_item_id = ${supplierItems.id} AND ssi.is_preferred
  )`.mapWith(Number);
}

@Injectable()
export class SupplierItemsDomainRepository extends PrimaryBaseRepository<typeof supplierItems> {
  constructor(database: PrimaryDatabaseService) {
    super(database, supplierItems);
  }

  // Returns paginated supplier item options — one row per (inventoryItem, uom) pair
  override async findForSelect<const TAllowed extends SelectAdditionalDefinitions = Record<never, never>>(
    config: FindForSelectConfig<TAllowed>,
    options?: {
      supplierId?: string;
      siteId?: string | null;
      purchaseOrderId?: string;
      excludeOnGoodsReceiptId?: string;
    },
  ): Promise<SelectQueryResultOf<TAllowed>> {
    // An order's items come from its site, priced as of its order date in its currency (none when the item has no price
    // in it), whichever workspace raises it
    const [purchaseOrder] = options?.purchaseOrderId
      ? await this.db
          .select({
            siteId: purchaseOrders.siteId,
            purchasingOrganizationId: purchaseOrders.purchasingOrganizationId,
            orderDate: purchaseOrders.orderDate,
            currencyCode: purchaseOrders.currencyCode,
          })
          .from(purchaseOrders)
          .where(eq(purchaseOrders.id, options.purchaseOrderId))
      : [];
    const siteId = purchaseOrder?.siteId ?? options?.siteId;
    const lookup = { asOf: purchaseOrder?.orderDate, currency: purchaseOrder?.currencyCode };
    const purchasingOrgId = purchaseOrder
      ? sql`${purchaseOrder.purchasingOrganizationId}::uuid`
      : workspacePurchasingOrgId();
    const pricedSiteId = siteParam(siteId);
    const conditions: SQL[] = [];

    // At a site — the order's, the named one, else the request's when it is a site workspace — only the items set up
    // there; otherwise every item of its suppliers
    if (siteId !== null) {
      const setUpAtSite = sql`EXISTS (
        SELECT 1 FROM ${supplierSourceList} ssi
        WHERE ssi.supplier_item_id = ${supplierItems.id}
          AND ssi.site_id = ${siteParam(siteId)}
      )`;
      conditions.push(siteId ? setUpAtSite : sql`(${currentSiteId()} is null or ${setUpAtSite})`);
    }

    if (options?.supplierId) {
      conditions.push(eq(supplierItems.supplierId, options.supplierId));
    }

    if (options?.purchaseOrderId) {
      const poId = options.purchaseOrderId;
      conditions.push(sql`NOT EXISTS (
        SELECT 1 FROM ${purchaseOrderItems} poi
        WHERE poi.purchase_order_id = ${poId}
          AND poi.inventory_item_id = ${supplierItems.inventoryItemId}
          AND poi.uom_id = ${supplierItems.uomId}
      )`);
    }

    if (options?.excludeOnGoodsReceiptId) {
      const grId = options.excludeOnGoodsReceiptId;
      conditions.push(sql`NOT EXISTS (
        SELECT 1 FROM ${goodsReceiptItems} gri
        WHERE gri.goods_receipt_id = ${grId}
          AND gri.inventory_item_id = ${supplierItems.inventoryItemId}
          AND gri.uom_id = ${supplierItems.uomId}
      )`);
    }

    return super.findForSelect({
      ...config,
      joins: this.selectJoins(),
      conditions,
      // The price in force in the order's purchasing org, else the workspace's, at the site (its own before the one for
      // all sites)
      additionals: {
        allowed: {
          ...config.additionals?.allowed,
          unitPrice: currentPriceColumnSql('unitPrice', purchasingOrgId, pricedSiteId, {
            ...lookup,
            map: (value) => BigInt(value as string),
          }),
          currencyCode: currentPriceColumnSql('currencyCode', purchasingOrgId, pricedSiteId, lookup),
          schemeBuyQty: currentPriceColumnSql('schemeBuyQty', purchasingOrgId, pricedSiteId, lookup),
          schemeFreeQty: currentPriceColumnSql('schemeFreeQty', purchasingOrgId, pricedSiteId, lookup),
          hasScheme: sql`(${currentPriceColumnSql('schemeBuyQty', purchasingOrgId, pricedSiteId, lookup)} IS NOT NULL AND ${currentPriceColumnSql('schemeFreeQty', purchasingOrgId, pricedSiteId, lookup)} IS NOT NULL)`,
        },
      },
    }) as Promise<SelectQueryResultOf<TAllowed>>;
  }

  // Returns paginated options of one supplier's items and units, with no price
  findForPlainSelectOptions<const TAllowed extends SelectAdditionalDefinitions = Record<never, never>>(
    config: FindForSelectConfig<TAllowed>,
    supplierId: string,
  ): Promise<SelectQueryResultOf<TAllowed>> {
    return super.findForSelect({
      ...config,
      joins: this.selectJoins(),
      conditions: [eq(supplierItems.supplierId, supplierId)],
    });
  }

  // Returns paginated options of the quotation's supplier's items and units that the quotation can take another line for
  findForQuotationSelectOptions<const TAllowed extends SelectAdditionalDefinitions = Record<never, never>>(
    config: FindForSelectConfig<TAllowed>,
    quotationId: string,
  ): Promise<SelectQueryResultOf<TAllowed>> {
    return super.findForSelect({
      ...config,
      joins: this.selectJoins(),
      conditions: [
        eq(supplierItems.supplierId, quotationSupplierId(quotationId)),
        unitQuotable(quotationId, supplierItems.inventoryItemId, supplierItems.uomId),
      ],
    });
  }

  // Joins a supplier item's inventory item, its category and its unit, which every supplier item picker reads
  private selectJoins(): RepositoryJoin[] {
    return [
      { table: inventoryItems, on: eq(inventoryItems.id, supplierItems.inventoryItemId), type: 'inner' },
      { table: categories, on: eq(categories.id, inventoryItems.categoryId), type: 'left' },
      { table: uom, on: eq(uom.id, supplierItems.uomId), type: 'inner' },
    ];
  }

  async findSupplierById(id: string): Promise<Supplier | undefined> {
    const [row] = await this.db.select().from(suppliers).where(eq(suppliers.id, id)).limit(1);
    return row as Supplier | undefined;
  }

  // Returns paginated supplier items for a supplier with item/UOM display fields and how many sites carry each
  async findItemsForTable(
    supplierId: string,
    options: { where?: SQL; orderBy?: SQL[]; limit: number; offset: number },
  ): Promise<{ result: SupplierItemTableRow[]; count: number }> {
    const baseWhere = eq(supplierItems.supplierId, supplierId);
    return this.findAllAndCount<SupplierItemTableRow>({
      select: {
        ...getColumns(supplierItems),
        inventoryItemName: inventoryItems.name,
        uomSymbol: uom.symbol,
        siteCount: siteItemCountSql(),
        preferredSiteCount: preferredSiteCountSql(),
      },
      joins: [
        { table: inventoryItems, on: eq(supplierItems.inventoryItemId, inventoryItems.id), type: 'inner' },
        { table: uom, on: eq(supplierItems.uomId, uom.id), type: 'inner' },
      ],
      where: options.where ? and(baseWhere, options.where) : baseWhere,
      orderBy: options.orderBy?.length ? options.orderBy : [desc(supplierItems.createdAt)],
      limit: options.limit,
      offset: options.offset,
    });
  }

  // current price
  async findSuppliersForItem(
    inventoryItemId: string,
    options: { where?: SQL; orderBy?: SQL[]; limit: number; offset: number },
    siteId?: string | null,
  ): Promise<{ result: InventoryItemSupplierRow[]; count: number }> {
    const baseWhere = eq(supplierItems.inventoryItemId, inventoryItemId);
    return this.findAllAndCount<InventoryItemSupplierRow>({
      select: {
        ...getColumns(supplierItems),
        supplierName: parties.displayName,
        siteCount: siteItemCountSql(),
        supplierCode: suppliers.code,
        uomSymbol: uom.symbol,
        ...siteItemTermsSelect(),
      },
      joins: [
        { table: uom, on: eq(supplierItems.uomId, uom.id), type: 'inner' },
        { table: suppliers, on: eq(supplierItems.supplierId, suppliers.id) },
        { table: parties, on: eq(suppliers.partyId, parties.id) },
        { table: supplierSourceList, on: siteItemJoin(siteId) },
      ],
      where: options.where ? and(baseWhere, options.where) : baseWhere,
      orderBy: options.orderBy?.length
        ? options.orderBy
        : [sql`${supplierSourceList.isPreferred} DESC NULLS LAST`, desc(supplierItems.createdAt)],
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Stable-ordered page for the mobile Relay suppliers feed: preferred at the site first, then newest, with an id
  // tie-breaker so the total order is deterministic (offset cursors don't skip/duplicate).
  async findSuppliersFeedKeyset(
    options: { where?: SQL; orderBy: SQL[]; limit: number },
    siteId?: string | null,
  ): Promise<{ rows: InventoryItemSupplierRow[]; hasMore: boolean }> {
    return this.findKeyset<InventoryItemSupplierRow>({
      select: {
        ...getColumns(supplierItems),
        supplierName: parties.displayName,
        siteCount: siteItemCountSql(),
        supplierCode: suppliers.code,
        uomSymbol: uom.symbol,
        ...siteItemTermsSelect(),
      },
      joins: [
        { table: suppliers, on: eq(supplierItems.supplierId, suppliers.id) },
        { table: parties, on: eq(suppliers.partyId, parties.id) },
        { table: uom, on: eq(supplierItems.uomId, uom.id) },
        { table: supplierSourceList, on: siteItemJoin(siteId) },
      ],
      where: options.where,
      orderBy: options.orderBy,
      limit: options.limit,
    });
  }

  // Creates a supplier item link
  async createSupplierItem(data: NewSupplierItem): Promise<SupplierItem> {
    const [row] = await this.db.insert(supplierItems).values(data).returning();
    return row as SupplierItem;
  }

  // Updates a supplier item link by ID
  async updateSupplierItem(id: string, data: Partial<NewSupplierItem>): Promise<SupplierItem> {
    const [row] = await this.db.update(supplierItems).set(data).where(eq(supplierItems.id, id)).returning();
    return row as SupplierItem;
  }

  // Deletes a supplier item link by ID
  async deleteSupplierItem(id: string): Promise<void> {
    await this.db.delete(supplierItems).where(eq(supplierItems.id, id));
  }

  // Sets a supplier item's code back to the previous one while it still carries the code that replaced it; whether it did
  async restoreCode(id: string, previousCode: string | null, replacingCode: string): Promise<boolean> {
    const rows = await this.db
      .update(supplierItems)
      .set({ supplierItemCode: previousCode })
      .where(and(eq(supplierItems.id, id), eq(supplierItems.supplierItemCode, replacingCode)))
      .returning({ id: supplierItems.id });
    return rows.length > 0;
  }

  // Deletes a supplier item that no other row points at, the ignored tables' aside; whether it did
  async deleteUnreferenced(id: string, ignored: PgTable[]): Promise<boolean> {
    const rows = await this.db
      .delete(supplierItems)
      .where(and(eq(supplierItems.id, id), not(rowIsReferenced(supplierItems, supplierItems.id, ignored))))
      .returning({ id: supplierItems.id });
    return rows.length > 0;
  }

  // Finds a supplier item by ID with inventory item name and UOM symbol
  async findSupplierItemById(
    id: string,
  ): Promise<(SupplierItem & { inventoryItemName: string; uomSymbol: string }) | undefined> {
    const [row] = await this.db
      .select({
        ...getColumns(supplierItems),
        inventoryItemName: inventoryItems.name,
        uomSymbol: uom.symbol,
      })
      .from(supplierItems)
      .innerJoin(inventoryItems, eq(supplierItems.inventoryItemId, inventoryItems.id))
      .innerJoin(uom, eq(supplierItems.uomId, uom.id))
      .where(eq(supplierItems.id, id))
      .limit(1);

    return row;
  }

  // Finds a supplier item by ID with display joins, supplier identity, and how many sites carry it
  async findItemDetailById(id: string): Promise<SupplierItemDetailRow | undefined> {
    const [row] = await this.db
      .select({
        ...getColumns(supplierItems),
        inventoryItemName: inventoryItems.name,
        uomSymbol: uom.symbol,
        supplierCode: suppliers.code,
        supplierCurrencyCode: supplierPoEnrollmentField<string | null>(
          supplierPoEnrollments.currencyCode,
          suppliers.id,
        ),
        supplierCurrencyCodes: supplierPoEnrollmentField<string[] | null>(
          supplierPoEnrollments.currencyCodes,
          suppliers.id,
        ),
        ...priceUsageSql(),
        siteCount: siteItemCountSql(),
        preferredSiteCount: preferredSiteCountSql(),
      })
      .from(supplierItems)
      .innerJoin(inventoryItems, eq(supplierItems.inventoryItemId, inventoryItems.id))
      .innerJoin(uom, eq(supplierItems.uomId, uom.id))
      .innerJoin(suppliers, eq(supplierItems.supplierId, suppliers.id))
      .where(eq(supplierItems.id, id))
      .limit(1);
    return row as SupplierItemDetailRow | undefined;
  }

  // Counts a supplier item's sites and prices, throwing when it is out of reach
  async findCountsOrThrow(id: string): Promise<SupplierItemCounts> {
    const counts = await this.findById<SupplierItemCounts>(id, { select: this.counts() });
    if (!counts) throw new NotFoundException('Supplier item not found.');
    return counts;
  }

  async findItemBySupplierInventoryItemAndUom(
    supplierId: string,
    inventoryItemId: string,
    uomId: string,
  ): Promise<SupplierItem | undefined> {
    const [row] = await this.db
      .select()
      .from(supplierItems)
      .where(
        and(
          eq(supplierItems.supplierId, supplierId),
          eq(supplierItems.inventoryItemId, inventoryItemId),
          eq(supplierItems.uomId, uomId),
        ),
      )
      .limit(1);
    return row as SupplierItem | undefined;
  }

  // Rejects a fractional minimum order for a unit that is only sold whole
  async assertMinOrderFitsUnit(uomId: string, minOrderQuantity: number | null | undefined): Promise<void> {
    if (minOrderQuantity == null || Number.isInteger(minOrderQuantity)) return;
    const [unit] = await this.db
      .select({ symbol: uom.symbol, allowDecimal: uom.allowDecimal })
      .from(uom)
      .where(eq(uom.id, uomId))
      .limit(1);
    if (!unit || unit.allowDecimal) return;
    throw new BadRequestException({
      label: 'Whole Units Only',
      detail: `${unit.symbol} is sold in whole units, so the minimum order must be a whole number.`,
      errors: [{ field: 'minOrderQuantity', message: `Whole ${unit.symbol} only` }],
    });
  }

  // Rejects a fractional minimum order when any of the supplier items is sold in a whole-only unit
  async assertMinOrderFitsUnits(supplierItemIds: string[], minOrderQuantity: number | null | undefined): Promise<void> {
    if (minOrderQuantity == null || Number.isInteger(minOrderQuantity)) return;
    const rows = await this.db
      .selectDistinct({ symbol: uom.symbol })
      .from(supplierItems)
      .innerJoin(uom, eq(supplierItems.uomId, uom.id))
      .where(and(inArray(supplierItems.id, supplierItemIds), eq(uom.allowDecimal, false)));
    if (rows.length === 0) return;
    const symbols = rows.map((row) => row.symbol).join(', ');
    throw new BadRequestException({
      label: 'Whole Units Only',
      detail: `Some selected items are sold in whole units (${symbols}), so the minimum order must be a whole number.`,
      errors: [{ field: 'minOrderQuantity', message: `Whole ${symbols} only` }],
    });
  }

  async findUomSymbol(uomId: string): Promise<string> {
    const [row] = await this.db.select({ symbol: uom.symbol }).from(uom).where(eq(uom.id, uomId)).limit(1);
    return row.symbol;
  }

  // Whether the supplier has a record in any purchasing org the workspace reads
  isEnrolledInPurchasingOrg(supplierId: string): Promise<boolean> {
    return this.db
      .select({ id: supplierPoEnrollments.id })
      .from(supplierPoEnrollments)
      .where(eq(supplierPoEnrollments.supplierId, supplierId))
      .limit(1)
      .then((rows) => rows.length > 0);
  }

  // Returns one page of a supplier's source list across its items, each entry with its item and unit, the lead time and
  // minimum order in force at its site, and whether the site buys the item, or every item, only from its source list
  findSourceListForTable(
    supplierId: string,
    options: { where?: SQL; orderBy?: SQL[]; limit: number; offset: number },
  ): Promise<{ result: SourceListTableRow[]; count: number }> {
    const scope = eq(supplierItems.supplierId, supplierId);
    const inForce = itemTermsInForce(siteItemPurchasingOrgId(), sql`${supplierSourceList.siteId}`);
    return this.findAllAndCount<SourceListTableRow>({
      select: {
        ...getColumns(supplierSourceList),
        inventoryItemName: inventoryItems.name,
        uomSymbol: uom.symbol,
        leadTimeDays: inForce.leadTimeDays,
        minOrderQuantity: inForce.minOrderQuantity,
        supplierItemsRequired: inventoryItemSites.supplierItemsRequired,
        siteSupplierItemsRequired: sql<boolean>`${siteRequiresSupplierItems(supplierSourceList.siteId)}`,
      },
      joins: [
        { table: supplierSourceList, on: eq(supplierSourceList.supplierItemId, supplierItems.id), type: 'inner' },
        { table: inventoryItems, on: eq(inventoryItems.id, supplierItems.inventoryItemId), type: 'inner' },
        { table: uom, on: eq(uom.id, supplierItems.uomId), type: 'inner' },
        {
          table: inventoryItemSites,
          on: and(
            eq(inventoryItemSites.inventoryItemId, supplierSourceList.inventoryItemId),
            eq(inventoryItemSites.siteId, supplierSourceList.siteId),
          ),
          type: 'left',
        },
      ],
      where: options.where ? and(scope, options.where) : scope,
      orderBy: options.orderBy?.length ? options.orderBy : [desc(supplierSourceList.createdAt)],
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Returns the unit the supplier sells each of the items in at the site — the preferred site item's, else the first set
  // up there, else the first of its supplier items — one row per item the supplier has
  findSiteUnits(
    supplierId: string,
    siteId: string,
    inventoryItemIds: string[],
  ): Promise<{ inventoryItemId: string; uomId: string }[]> {
    return this.db
      .selectDistinctOn([supplierItems.inventoryItemId], {
        inventoryItemId: supplierItems.inventoryItemId,
        uomId: supplierItems.uomId,
      })
      .from(supplierItems)
      .leftJoin(supplierSourceList, this.siteItemAt(siteId))
      .where(and(eq(supplierItems.supplierId, supplierId), inArray(supplierItems.inventoryItemId, inventoryItemIds)))
      .orderBy(supplierItems.inventoryItemId, ...this.siteItemsFirst());
  }

  // Returns the lead time at the site of every unit the supplier sells each of the items in — in force in the purchasing
  // org the site buys it through — site items first, preferred first
  findSiteLeadTimes(
    supplierId: string,
    siteId: string,
    inventoryItemIds: string[],
  ): Promise<{ inventoryItemId: string; uomId: string; leadTimeDays: number }[]> {
    return this.db
      .select({
        inventoryItemId: supplierItems.inventoryItemId,
        uomId: supplierItems.uomId,
        leadTimeDays: itemTermsInForce(siteItemPurchasingOrgId(), sql`${siteId}::uuid`).leadTimeDays,
      })
      .from(supplierItems)
      .leftJoin(supplierSourceList, this.siteItemAt(siteId))
      .where(and(eq(supplierItems.supplierId, supplierId), inArray(supplierItems.inventoryItemId, inventoryItemIds)))
      .orderBy(...this.siteItemsFirst());
  }

  // Returns the supplier's source list entries in force at the site for the given items, with their unit and whether
  // they are blocked
  findSourceListEntries(supplierId: string, siteId: string, inventoryItemIds: string[]): Promise<SourceListEntryRow[]> {
    return this.db
      .select({
        inventoryItemId: supplierSourceList.inventoryItemId,
        uomId: supplierItems.uomId,
        isBlocked: supplierSourceList.isBlocked,
      })
      .from(supplierSourceList)
      .innerJoin(supplierItems, eq(supplierItems.id, supplierSourceList.supplierItemId))
      .where(
        and(
          eq(supplierItems.supplierId, supplierId),
          eq(supplierSourceList.siteId, siteId),
          inArray(supplierSourceList.inventoryItemId, inventoryItemIds),
          sourceListInForce(),
        ),
      );
  }

  // Returns the sites a supplier item is set up at
  async findCarriedSiteIds(supplierItemId: string): Promise<string[]> {
    const rows = await this.db
      .select({ siteId: supplierSourceList.siteId })
      .from(supplierSourceList)
      .where(eq(supplierSourceList.supplierItemId, supplierItemId));
    return rows.map((row) => row.siteId);
  }

  // Finds a supplier item's site item at one site
  async findSiteItem(supplierItemId: string, siteId: string): Promise<SupplierSourceListEntry | undefined> {
    const [row] = await this.db
      .select()
      .from(supplierSourceList)
      .where(and(eq(supplierSourceList.supplierItemId, supplierItemId), eq(supplierSourceList.siteId, siteId)))
      .limit(1);
    return row as SupplierSourceListEntry | undefined;
  }

  // Returns the sites a supplier item is set up at
  async findSiteIdsOfItem(supplierItemId: string): Promise<string[]> {
    const rows = await this.db
      .select({ siteId: supplierSourceList.siteId })
      .from(supplierSourceList)
      .where(eq(supplierSourceList.supplierItemId, supplierItemId));
    return rows.map((row) => row.siteId);
  }

  // Finds the site items of the given supplier items at the given sites
  async findSiteItemsFor(supplierItemIds: string[], siteIds: string[]): Promise<SupplierSourceListEntry[]> {
    if (supplierItemIds.length === 0 || siteIds.length === 0) return [];
    const rows = await this.db
      .select()
      .from(supplierSourceList)
      .where(
        and(inArray(supplierSourceList.supplierItemId, supplierItemIds), inArray(supplierSourceList.siteId, siteIds)),
      );
    return rows as SupplierSourceListEntry[];
  }

  // Inserts site items
  async insertSiteItems(
    rows: Omit<NewSupplierSourceListEntry, 'organizationId'>[],
  ): Promise<SupplierSourceListEntry[]> {
    if (rows.length === 0) return [];
    return (await this.db.insert(supplierSourceList).values(rows).returning()) as SupplierSourceListEntry[];
  }

  // How many price rows the supplier items have, and in how many purchasing orgs — any price history blocks deleting them
  async countPrices(supplierItemIds: string[]): Promise<{ prices: number; purchasingOrgs: number }> {
    const [row] = await this.db
      .select({
        prices: sql<number>`count(*)::int`.mapWith(Number),
        purchasingOrgs: sql<number>`count(distinct ${supplierItemPrices.purchasingOrganizationId})::int`.mapWith(
          Number,
        ),
      })
      .from(supplierItemPrices)
      .where(inArray(supplierItemPrices.supplierItemId, supplierItemIds));
    return { prices: row?.prices ?? 0, purchasingOrgs: row?.purchasingOrgs ?? 0 };
  }

  // Loads the supplier item's own lead time and minimum order in the request's purchasing org, for one site or (null) for
  // every site, if it sets any there
  async findPurchasingOrgData(
    supplierItemId: string,
    siteId: string | null,
  ): Promise<SupplierItemPurchasingOrg | undefined> {
    const [row] = await this.db
      .select()
      .from(supplierItemPurchasingOrgs)
      .where(
        and(
          eq(supplierItemPurchasingOrgs.supplierItemId, supplierItemId),
          eq(supplierItemPurchasingOrgs.purchasingOrganizationId, currentPurchasingOrgId()),
          siteId ? eq(supplierItemPurchasingOrgs.siteId, siteId) : isNull(supplierItemPurchasingOrgs.siteId),
        ),
      )
      .limit(1);
    return row;
  }

  // Writes the supplier item's own lead time and minimum order in the request's purchasing org, for one site or every site
  async upsertPurchasingOrgData(
    data: Pick<NewSupplierItemPurchasingOrg, 'supplierItemId' | 'siteId' | 'leadTimeDays' | 'minOrderQuantity'>,
  ): Promise<void> {
    const existing = await this.findPurchasingOrgData(data.supplierItemId, data.siteId ?? null);
    if (existing) {
      await this.db
        .update(supplierItemPurchasingOrgs)
        .set({ leadTimeDays: data.leadTimeDays, minOrderQuantity: data.minOrderQuantity })
        .where(eq(supplierItemPurchasingOrgs.id, existing.id));
      return;
    }
    await this.db.insert(supplierItemPurchasingOrgs).values(data);
  }

  // Updates the supplier's items among the given ids; returns the ids updated
  async bulkUpdateSupplierItems(
    supplierId: string,
    ids: string[],
    data: Pick<Partial<NewSupplierItem>, 'minOrderQuantity' | 'defaultLeadTimeDays'>,
  ): Promise<string[]> {
    const rows = await this.db
      .update(supplierItems)
      .set(data)
      .where(and(eq(supplierItems.supplierId, supplierId), inArray(supplierItems.id, ids)))
      .returning({ id: supplierItems.id });
    return rows.map((row) => row.id);
  }

  // Clears the preferred flag of every other supplier for an inventory item at a site
  async clearPreferredAtSite(inventoryItemId: string, siteId: string, exceptSupplierSiteItemId: string): Promise<void> {
    await this.db
      .update(supplierSourceList)
      .set({ isPreferred: false })
      .where(
        and(
          eq(supplierSourceList.inventoryItemId, inventoryItemId),
          eq(supplierSourceList.siteId, siteId),
          eq(supplierSourceList.isPreferred, true),
          ne(supplierSourceList.id, exceptSupplierSiteItemId),
        ),
      );
  }

  // Finds a site item by id
  async findSiteItemById(id: string): Promise<SupplierSourceListEntry | undefined> {
    const [row] = await this.db.select().from(supplierSourceList).where(eq(supplierSourceList.id, id)).limit(1);
    return row as SupplierSourceListEntry | undefined;
  }

  // Updates a site item by id
  async updateSiteItem(id: string, data: Partial<NewSupplierSourceListEntry>): Promise<void> {
    await this.db.update(supplierSourceList).set(data).where(eq(supplierSourceList.id, id));
  }

  // Deletes a site item by id
  async deleteSiteItem(id: string): Promise<void> {
    await this.db.delete(supplierSourceList).where(eq(supplierSourceList.id, id));
  }

  // Joins a supplier item to its setup at the site, if any
  private siteItemAt(siteId: string): SQL {
    return and(eq(supplierSourceList.supplierItemId, supplierItems.id), eq(supplierSourceList.siteId, siteId)) as SQL;
  }

  // Orders a supplier item's rows by its setup at the site: set up first, preferred first, then the oldest
  private siteItemsFirst(): SQL[] {
    return [sql`${supplierSourceList.id} is null`, desc(supplierSourceList.isPreferred), asc(supplierItems.createdAt)];
  }

  // Counts the rows each of a supplier item's list tabs shows: the sites it is set up at and its prices, both as far as
  // the request can read them
  private counts() {
    return {
      siteItemCount: this.db.$count(supplierSourceList, eq(supplierSourceList.supplierItemId, supplierItems.id)),
      priceCount: this.db.$count(supplierItemPrices, eq(supplierItemPrices.supplierItemId, supplierItems.id)),
    };
  }
}
