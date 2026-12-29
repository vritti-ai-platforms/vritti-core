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
  not,
  or,
  type SQL,
  sql,
} from '@vritti/api-sdk/drizzle-orm';
import { type AnyPgColumn, alias, type PgTable, QueryBuilder } from '@vritti/api-sdk/drizzle-pg-core';
import {
  type FindForSelectConfig,
  type SelectAdditionalDefinitions,
  type SelectQueryResultOf,
} from '@vritti/api-sdk/select';
import {
  categories,
  currentSiteId,
  goodsReceiptItems,
  inventoryItemSourcingRules,
  inventoryItems,
  mrpRank,
  type NewSupplierItem,
  type NewSupplierItemPurchasingData,
  type OrderQuantityTerms,
  parties,
  preferredInForce,
  preferredSiteCount,
  purchaseOrderItems,
  purchaseOrders,
  quotationSupplierId,
  rowIsReferenced,
  SourcingRuleValues,
  type Supplier,
  type SupplierItem,
  type SupplierItemPurchasingData,
  sourcingRuleInForce,
  supplierItemPrices,
  supplierItemPurchasingData,
  supplierItems,
  supplierPoEnrollments,
  suppliers,
  unitQuotable,
  uom,
} from '@/db/schema';
import {
  type PurchasingDataScope,
  PurchasingDataScopeValues,
} from '../dto/entity/supplier-item-purchasing-data-row.dto';
import type { SupplierSourcingRuleTermsRow } from '../dto/entity/supplier-sourcing-rule-terms.dto';
import { supplierItemsOfRule } from './sourcing-rules.repository';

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

// One of the supplier item's own values in its purchasing data: the site's own row when a site is given, else the row
// for every site
function purchasingDataValueSql(column: AnyPgColumn, purchasingOrgId: SQL, siteId: SQL | null): SQL {
  return sql`(${new QueryBuilder()
    .select({ value: column })
    .from(supplierItemPurchasingData)
    .where(
      and(
        eq(supplierItemPurchasingData.supplierItemId, supplierItems.id),
        sql`${supplierItemPurchasingData.purchasingOrganizationId} = ${purchasingOrgId}`,
        siteId ? sql`${supplierItemPurchasingData.siteId} = ${siteId}` : isNull(supplierItemPurchasingData.siteId),
      ),
    )})`;
}

// The one fallback order of a supplier item's lead time or minimum order, for every reader: the site's own, else the
// purchasing org's for every site, else the organization's default
export function termInForce(
  siteValue: SQL | AnyPgColumn,
  everySiteValue: SQL | AnyPgColumn,
  orgDefault: SQL | AnyPgColumn,
): SQL {
  return sql`coalesce(${siteValue}, ${everySiteValue}, ${orgDefault})`;
}

// The scope termInForce takes a value from
export function termScope(siteValue: SQL | AnyPgColumn, everySiteValue: SQL | AnyPgColumn): SQL<PurchasingDataScope> {
  return sql<PurchasingDataScope>`case
    when ${siteValue} is not null then ${PurchasingDataScopeValues.SITE}
    when ${everySiteValue} is not null then ${PurchasingDataScopeValues.PURCHASING_ORG}
    else ${PurchasingDataScopeValues.ORG}
  end`;
}

// One of the supplier item's values in a purchasing org, field by field, in termInForce's order; with no site the
// purchasing org's for every site, else the organization default
function inForceSql<T>(column: AnyPgColumn, orgDefault: SQL | AnyPgColumn, purchasingOrgId: SQL, siteId?: SQL): SQL<T> {
  const siteValue = siteId ? purchasingDataValueSql(column, purchasingOrgId, siteId) : sql`null`;
  return sql<T>`${termInForce(siteValue, purchasingDataValueSql(column, purchasingOrgId, null), orgDefault)}`;
}

// The supplier item's lead time and minimum order in a purchasing org, at a site when given: the site's own, else the
// purchasing org's for every site, else the organization's default
export function itemTermsInForce(purchasingOrgId: SQL, siteId?: SQL) {
  return {
    leadTimeDays: inForceSql<number | null>(
      supplierItemPurchasingData.leadTimeDays,
      supplierItems.defaultLeadTimeDays,
      purchasingOrgId,
      siteId,
    ).mapWith((value: unknown) => (value == null ? null : Number(value))),
    minOrderQuantity: inForceSql<number | null>(
      supplierItemPurchasingData.minOrderQuantity,
      supplierItems.minOrderQuantity,
      purchasingOrgId,
      siteId,
    ).mapWith((value: unknown) => (value == null ? null : Number(value))),
    orderMultiple: inForceSql<number | null>(
      supplierItemPurchasingData.orderMultiple,
      sql`null`,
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

// A purchasing org id as a typed SQL parameter; none (NULL) leaves only the organization's defaults and no price
function purchasingOrgParam(purchasingOrgId: string | null): SQL {
  return sql`${purchasingOrgId}::uuid`;
}

// The terms a site buys a supplier item on through a purchasing org
export type PurchasingTermsAt = { siteId: string | null | undefined; purchasingOrgId: string | null };

// Selects a joined sourcing rule, and the lead time, minimum order and price in force today in the purchasing org at the
// site
function sourcingRuleTermsSelect(at: PurchasingTermsAt) {
  const purchasingOrgId = purchasingOrgParam(at.purchasingOrgId);
  const siteId = siteParam(at.siteId);
  const inForce = itemTermsInForce(purchasingOrgId, siteId);
  return {
    supplierSourcingRuleId: inventoryItemSourcingRules.id,
    siteIsPreferred: sql<boolean | null>`${preferredInForce()}`,
    siteIsBlocked: sql<boolean | null>`${eq(inventoryItemSourcingRules.rule, SourcingRuleValues.BLOCKED)}`,
    siteValidFrom: inventoryItemSourcingRules.validFrom,
    siteValidTo: inventoryItemSourcingRules.validTo,
    inForceLeadTimeDays: inForce.leadTimeDays,
    inForceMinOrderQuantity: inForce.minOrderQuantity,
    inForceOrderMultiple: inForce.orderMultiple,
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

// Joins the sourcing rule a site holds for the supplier item's supplier and item today (a supplier has one at a time)
function sourcingRuleJoin(siteId: string | null | undefined): SQL {
  return and(
    supplierItemsOfRule(),
    sql`${inventoryItemSourcingRules.siteId} = ${siteParam(siteId)}`,
    sourcingRuleInForce(),
  ) as SQL;
}

const sitePurchasingData = alias(supplierItemPurchasingData, 'site_purchasing_data');
const everySitePurchasingData = alias(supplierItemPurchasingData, 'every_site_purchasing_data');
const displayUom = alias(uom, 'display_uom');

// Whether the purchasing data table's site holds a value of the item's own
export function purchasingDataSetHere(): SQL<boolean> {
  return sql<boolean>`(${sitePurchasingData.leadTimeDays} is not null or ${sitePurchasingData.minOrderQuantity} is not null or ${sitePurchasingData.orderMultiple} is not null or ${sitePurchasingData.underDeliveryTolerancePct} is not null or ${sitePurchasingData.overDeliveryTolerancePct} is not null or coalesce(${sitePurchasingData.unlimitedOverDelivery}, false))`;
}

export type SupplierItemTableRow = SupplierItem & {
  inventoryItemName: string;
  uomSymbol: string;
  preferredSiteCount: number;
};

export type SupplierSourcingRuleTableRow = SupplierItem &
  SupplierSourcingRuleTermsRow & { inventoryItemName: string; uomSymbol: string };

// The supplier's default and accepted currencies come along: an item's prices may be in any of them
type SupplierCurrencies = { supplierCurrencyCode: string; supplierCurrencyCodes: string[] };

// The item's price history, which decides whether it can be deleted and whether its unit can change
export type PriceUsage = { priceCount: number; pricedPurchasingOrgCount: number };

export type SupplierSourcingRuleDetailRow = SupplierSourcingRuleTableRow & {
  supplierCode: string | null;
} & SupplierCurrencies &
  PriceUsage;

export type PurchasingDataRow = {
  supplierItemId: string;
  supplierId: string;
  supplierName: string;
  supplierCode: string;
  inventoryItemId: string;
  inventoryItemName: string;
  uomId: string;
  uomSymbol: string;
  uomDecimals: number;
  displayUomId: string;
  displayUomSymbol: string;
  supplierItemCode: string | null;
  supplierItemName: string | null;
  siteId: string;
  unitPrice: bigint | null;
  currencyCode: string | null;
  leadTimeDays: number | null;
  leadTimeScope: PurchasingDataScope;
  minOrderQuantity: number | null;
  minOrderScope: PurchasingDataScope;
  orderMultiple: number | null;
  orderMultipleScope: PurchasingDataScope;
  fallbackLeadTimeDays: number | null;
  fallbackMinOrderQuantity: number | null;
  fallbackLeadTimeScope: PurchasingDataScope;
  fallbackMinOrderScope: PurchasingDataScope;
  fallbackOrderMultiple: number | null;
  fallbackOrderMultipleScope: PurchasingDataScope;
  ownDelivery: PurchasingDataDelivery | null;
  fallbackDelivery: PurchasingDataDelivery | null;
  hasOwnValues: boolean;
};

// How far a delivery of a supplier item may stray from what is ordered, as set at one level; null values follow the
// supplier's buying terms
export type PurchasingDataDelivery = {
  underDeliveryTolerancePct: number | null;
  overDeliveryTolerancePct: number | null;
  unlimitedOverDelivery: boolean;
};

// The delivery tolerances a joined purchasing data row holds; null when the level has no row
function deliveryOf(level: typeof sitePurchasingData | typeof everySitePurchasingData): SQL<PurchasingDataDelivery> {
  return sql<PurchasingDataDelivery>`case when ${level.id} is null then null else jsonb_build_object('underDeliveryTolerancePct', ${level.underDeliveryTolerancePct}, 'overDeliveryTolerancePct', ${level.overDeliveryTolerancePct}, 'unlimitedOverDelivery', ${level.unlimitedOverDelivery}) end`;
}

// The supplier items a purchasing data table lists: one supplier's, or every supplier's of one inventory item
export type PurchasingDataOf = { supplierId: string } | { inventoryItemId: string };

// A site and the purchasing org it buys through
export type PurchasingDataAt = { siteId: string; purchasingOrgId: string };

// A site and the purchasing org an order buys through; none (an order raised outside one) reads the organization's
// defaults
export type SiteTermsAt = { siteId: string; purchasingOrgId: string | null };

export type SupplierItemTerms = { leadTimeDays: number | null } & OrderQuantityTerms;

export type InventoryItemSupplierRow = SupplierItem &
  SupplierSourcingRuleTermsRow & { supplierName: string; supplierCode: string; uomSymbol: string; siteCount: number };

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

// Number of sites with a sourcing rule for the supplier item's supplier and item
function sourcingRuleCountSql(): SQL<number> {
  return sql<number>`(
    SELECT count(*)::int FROM ${inventoryItemSourcingRules} ssi WHERE ssi.supplier_id = ${supplierItems.supplierId} AND ssi.inventory_item_id = ${supplierItems.inventoryItemId}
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
      purchasingOrganizationId?: string;
      excludeOnGoodsReceiptId?: string;
    },
  ): Promise<SelectQueryResultOf<TAllowed>> {
    // An order's items come from its site, priced in its purchasing org as of its order date in its currency (none when
    // the item has no price in it), whichever workspace raises it; before an order exists, priced in the named
    // purchasing org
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
    const purchasingOrgId = purchasingOrgParam(
      purchaseOrder ? purchaseOrder.purchasingOrganizationId : (options?.purchasingOrganizationId ?? null),
    );
    const pricedSiteId = siteParam(siteId);
    const conditions: SQL[] = [];

    // At a site — the order's, the named one, else the request's when it is a site workspace — only the items set up
    // there; otherwise every item of its suppliers
    if (siteId !== null) {
      const setUpAtSite = sql`EXISTS (
        SELECT 1 FROM ${inventoryItemSourcingRules} ssi
        WHERE ssi.supplier_id = ${supplierItems.supplierId} AND ssi.inventory_item_id = ${supplierItems.inventoryItemId}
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

  // Returns paginated supplier items for a supplier with item/UOM display fields and how many sites prefer each
  async findItemsForTable(
    supplierId: string,
    options: { where?: SQL; orderBy?: SQL[]; limit: number; offset: number },
  ): Promise<{ result: (SupplierItemTableRow & PriceUsage)[]; count: number }> {
    const baseWhere = eq(supplierItems.supplierId, supplierId);
    return this.findAllAndCount<SupplierItemTableRow & PriceUsage>({
      select: {
        ...getColumns(supplierItems),
        inventoryItemName: inventoryItems.name,
        uomSymbol: uom.symbol,
        preferredSiteCount: preferredSiteCount(supplierItems.supplierId, supplierItems.inventoryItemId),
        ...priceUsageSql(),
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

  // Returns one page of the item's supplier items with their terms and price in force today in the purchasing org at the
  // site
  async findSuppliersForItem(
    inventoryItemId: string,
    options: { where?: SQL; orderBy?: SQL[]; limit: number; offset: number },
    at: PurchasingTermsAt,
  ): Promise<{ result: InventoryItemSupplierRow[]; count: number }> {
    const baseWhere = eq(supplierItems.inventoryItemId, inventoryItemId);
    return this.findAllAndCount<InventoryItemSupplierRow>({
      select: {
        ...getColumns(supplierItems),
        supplierName: parties.displayName,
        siteCount: sourcingRuleCountSql(),
        supplierCode: suppliers.code,
        uomSymbol: uom.symbol,
        ...sourcingRuleTermsSelect(at),
      },
      joins: [
        { table: uom, on: eq(supplierItems.uomId, uom.id), type: 'inner' },
        { table: suppliers, on: eq(supplierItems.supplierId, suppliers.id) },
        { table: parties, on: eq(suppliers.partyId, parties.id) },
        { table: inventoryItemSourcingRules, on: sourcingRuleJoin(at.siteId) },
      ],
      where: options.where ? and(baseWhere, options.where) : baseWhere,
      orderBy: options.orderBy?.length ? options.orderBy : [asc(parties.displayName), asc(uom.symbol)],
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Stable-ordered page for the mobile Relay suppliers feed: preferred at the site first, then newest, with an id
  // tie-breaker so the total order is deterministic (offset cursors don't skip/duplicate).
  async findSuppliersFeedKeyset(
    options: { where?: SQL; orderBy: SQL[]; limit: number },
    at: PurchasingTermsAt,
  ): Promise<{ rows: InventoryItemSupplierRow[]; hasMore: boolean }> {
    return this.findKeyset<InventoryItemSupplierRow>({
      select: {
        ...getColumns(supplierItems),
        supplierName: parties.displayName,
        siteCount: sourcingRuleCountSql(),
        supplierCode: suppliers.code,
        uomSymbol: uom.symbol,
        ...sourcingRuleTermsSelect(at),
      },
      joins: [
        { table: suppliers, on: eq(supplierItems.supplierId, suppliers.id) },
        { table: parties, on: eq(suppliers.partyId, parties.id) },
        { table: uom, on: eq(supplierItems.uomId, uom.id) },
        { table: inventoryItemSourcingRules, on: sourcingRuleJoin(at.siteId) },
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

  // The units the supplier items are sold in, each with the decimals it takes
  findUnitsOf(supplierItemIds: string[]): Promise<{ symbol: string; decimals: number }[]> {
    return this.db
      .selectDistinct({ symbol: uom.symbol, decimals: uom.decimals })
      .from(supplierItems)
      .innerJoin(uom, eq(supplierItems.uomId, uom.id))
      .where(inArray(supplierItems.id, supplierItemIds));
  }

  // The unit's symbol and the decimals it takes
  async findUnit(uomId: string): Promise<{ symbol: string; decimals: number } | undefined> {
    const [row] = await this.db
      .select({ symbol: uom.symbol, decimals: uom.decimals })
      .from(uom)
      .where(eq(uom.id, uomId))
      .limit(1);
    return row;
  }

  // The minimum order and order multiple in force for each supplier item in the purchasing org, at a site or (null) for
  // every site
  findOrderTerms(
    supplierItemIds: string[],
    purchasingOrgId: string,
    siteId: string | null,
  ): Promise<({ inventoryItemName: string; uomSymbol: string } & OrderQuantityTerms)[]> {
    const inForce = itemTermsInForce(purchasingOrgParam(purchasingOrgId), siteId ? siteParam(siteId) : undefined);
    return this.db
      .select({
        inventoryItemName: inventoryItems.name,
        uomSymbol: uom.symbol,
        minOrderQuantity: inForce.minOrderQuantity,
        orderMultiple: inForce.orderMultiple,
      })
      .from(supplierItems)
      .innerJoin(inventoryItems, eq(inventoryItems.id, supplierItems.inventoryItemId))
      .innerJoin(uom, eq(uom.id, supplierItems.uomId))
      .where(inArray(supplierItems.id, supplierItemIds));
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

  // Returns one page of supplier items — one supplier's, or every supplier's of an inventory item — with the price, lead
  // time and minimum order in force in the purchasing org at the site, the scope each term comes from — the site's own,
  // the purchasing org's for every site, else the organization's — and what each falls back to
  findPurchasingDataForTable(
    of: PurchasingDataOf,
    at: PurchasingDataAt,
    options: { where?: SQL; orderBy?: SQL[]; limit: number; offset: number },
  ): Promise<{ result: PurchasingDataRow[]; count: number }> {
    const site = sitePurchasingData;
    const every = everySitePurchasingData;
    const toNumber = (value: unknown) => (value == null ? null : Number(value));
    const purchasingOrgId = purchasingOrgParam(at.purchasingOrgId);
    const siteId = sql`${at.siteId}::uuid`;
    const rows =
      'supplierId' in of
        ? eq(supplierItems.supplierId, of.supplierId)
        : eq(supplierItems.inventoryItemId, of.inventoryItemId);
    return this.findAllAndCount<PurchasingDataRow>({
      select: {
        supplierItemId: supplierItems.id,
        supplierId: supplierItems.supplierId,
        supplierName: parties.displayName,
        supplierCode: suppliers.code,
        inventoryItemId: supplierItems.inventoryItemId,
        inventoryItemName: inventoryItems.name,
        uomId: supplierItems.uomId,
        uomSymbol: uom.symbol,
        uomDecimals: uom.decimals,
        displayUomId: inventoryItems.displayUomId,
        displayUomSymbol: displayUom.symbol,
        supplierItemCode: supplierItems.supplierItemCode,
        supplierItemName: supplierItems.supplierItemName,
        siteId: sql<string>`${siteId}`,
        unitPrice: currentPriceSql(purchasingOrgId, siteId),
        currencyCode: currentPriceColumnSql<string>('currencyCode', purchasingOrgId, siteId),
        leadTimeDays: sql<
          number | null
        >`${termInForce(site.leadTimeDays, every.leadTimeDays, supplierItems.defaultLeadTimeDays)}`,
        leadTimeScope: termScope(site.leadTimeDays, every.leadTimeDays),
        minOrderQuantity: sql<
          number | null
        >`${termInForce(site.minOrderQuantity, every.minOrderQuantity, supplierItems.minOrderQuantity)}`.mapWith(
          toNumber,
        ),
        minOrderScope: termScope(site.minOrderQuantity, every.minOrderQuantity),
        orderMultiple: sql<number | null>`${termInForce(site.orderMultiple, every.orderMultiple, sql`null`)}`.mapWith(
          toNumber,
        ),
        orderMultipleScope: termScope(site.orderMultiple, every.orderMultiple),
        // What an empty value at the site falls back to: the purchasing org's for every site, else the default
        fallbackLeadTimeDays: sql<
          number | null
        >`${termInForce(sql`null`, every.leadTimeDays, supplierItems.defaultLeadTimeDays)}`,
        fallbackMinOrderQuantity: sql<
          number | null
        >`${termInForce(sql`null`, every.minOrderQuantity, supplierItems.minOrderQuantity)}`.mapWith(toNumber),
        fallbackLeadTimeScope: termScope(sql`null`, every.leadTimeDays),
        fallbackMinOrderScope: termScope(sql`null`, every.minOrderQuantity),
        fallbackOrderMultiple: sql<number | null>`${every.orderMultiple}`.mapWith(toNumber),
        fallbackOrderMultipleScope: termScope(sql`null`, every.orderMultiple),
        ownDelivery: deliveryOf(site),
        fallbackDelivery: deliveryOf(every),
        hasOwnValues: purchasingDataSetHere(),
      },
      joins: [
        { table: inventoryItems, on: eq(inventoryItems.id, supplierItems.inventoryItemId), type: 'inner' },
        { table: uom, on: eq(uom.id, supplierItems.uomId), type: 'inner' },
        { table: displayUom, on: eq(displayUom.id, inventoryItems.displayUomId), type: 'inner' },
        { table: suppliers, on: eq(suppliers.id, supplierItems.supplierId), type: 'inner' },
        { table: parties, on: eq(parties.id, suppliers.partyId), type: 'inner' },
        {
          // The site's own values
          table: site,
          on: and(
            eq(site.supplierItemId, supplierItems.id),
            sql`${site.purchasingOrganizationId} = ${purchasingOrgId}`,
            sql`${site.siteId} = ${siteId}`,
          ),
          type: 'left',
        },
        {
          // The purchasing org's values for every site
          table: every,
          on: and(
            eq(every.supplierItemId, supplierItems.id),
            sql`${every.purchasingOrganizationId} = ${purchasingOrgId}`,
            isNull(every.siteId),
          ),
          type: 'left',
        },
      ],
      where: options.where ? and(rows, options.where) : rows,
      orderBy: options.orderBy?.length
        ? options.orderBy
        : 'supplierId' in of
          ? [asc(inventoryItems.name), asc(uom.symbol)]
          : [asc(parties.displayName), asc(uom.symbol)],
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Returns which suppliers sell each of the items, one row per supplier and item however many units it sells it in
  findSellersOf(inventoryItemIds: string[]): Promise<{ supplierId: string; inventoryItemId: string }[]> {
    return this.db
      .selectDistinct({ supplierId: supplierItems.supplierId, inventoryItemId: supplierItems.inventoryItemId })
      .from(supplierItems)
      .where(inArray(supplierItems.inventoryItemId, inventoryItemIds));
  }

  // Returns the unit the supplier sells each item in at the site: the preferred rule's first, one row per item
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
      .leftJoin(inventoryItemSourcingRules, this.sourcingRuleAt(siteId))
      .where(and(eq(supplierItems.supplierId, supplierId), inArray(supplierItems.inventoryItemId, inventoryItemIds)))
      .orderBy(supplierItems.inventoryItemId, ...this.sourcingRulesFirst());
  }

  // Returns the lead time and minimum order in force in the purchasing org at the site for every unit the supplier sells
  // each of the items in
  findSiteTerms(
    supplierId: string,
    at: SiteTermsAt,
    inventoryItemIds: string[],
  ): Promise<({ inventoryItemId: string; uomId: string } & SupplierItemTerms)[]> {
    const siteId = at.siteId;
    const inForce = itemTermsInForce(purchasingOrgParam(at.purchasingOrgId), sql`${siteId}::uuid`);
    return this.db
      .select({
        inventoryItemId: supplierItems.inventoryItemId,
        uomId: supplierItems.uomId,
        leadTimeDays: inForce.leadTimeDays,
        minOrderQuantity: inForce.minOrderQuantity,
        orderMultiple: inForce.orderMultiple,
      })
      .from(supplierItems)
      .leftJoin(inventoryItemSourcingRules, this.sourcingRuleAt(siteId))
      .where(and(eq(supplierItems.supplierId, supplierId), inArray(supplierItems.inventoryItemId, inventoryItemIds)))
      .orderBy(...this.sourcingRulesFirst());
  }

  // The lead time and minimum order each of the suppliers sells one item on in each unit in the purchasing org at the site,
  // the same terms findSiteTerms reads, sourcing-rule units first
  findSiteTermsForSuppliers(
    supplierIds: string[],
    at: SiteTermsAt,
    inventoryItemId: string,
  ): Promise<({ supplierId: string; uomId: string } & SupplierItemTerms)[]> {
    const siteId = at.siteId;
    const inForce = itemTermsInForce(purchasingOrgParam(at.purchasingOrgId), sql`${siteId}::uuid`);
    return this.db
      .select({
        supplierId: supplierItems.supplierId,
        uomId: supplierItems.uomId,
        leadTimeDays: inForce.leadTimeDays,
        minOrderQuantity: inForce.minOrderQuantity,
        orderMultiple: inForce.orderMultiple,
      })
      .from(supplierItems)
      .leftJoin(inventoryItemSourcingRules, this.sourcingRuleAt(siteId))
      .where(and(inArray(supplierItems.supplierId, supplierIds), eq(supplierItems.inventoryItemId, inventoryItemId)))
      .orderBy(...this.sourcingRulesFirst());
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
  async findPurchasingData(
    supplierItemId: string,
    purchasingOrgId: string,
    siteId: string | null,
  ): Promise<SupplierItemPurchasingData | undefined> {
    const [row] = await this.db
      .select()
      .from(supplierItemPurchasingData)
      .where(
        and(
          eq(supplierItemPurchasingData.supplierItemId, supplierItemId),
          eq(supplierItemPurchasingData.purchasingOrganizationId, purchasingOrgId),
          siteId ? eq(supplierItemPurchasingData.siteId, siteId) : isNull(supplierItemPurchasingData.siteId),
        ),
      )
      .limit(1);
    return row;
  }

  // Writes the supplier item's own lead time and minimum order in a purchasing org, for one site or every site
  async upsertPurchasingData(
    data: Pick<
      NewSupplierItemPurchasingData,
      | 'supplierItemId'
      | 'purchasingOrganizationId'
      | 'siteId'
      | 'leadTimeDays'
      | 'minOrderQuantity'
      | 'orderMultiple'
      | 'underDeliveryTolerancePct'
      | 'overDeliveryTolerancePct'
      | 'unlimitedOverDelivery'
    > & { purchasingOrganizationId: string },
  ): Promise<void> {
    const existing = await this.findPurchasingData(
      data.supplierItemId,
      data.purchasingOrganizationId,
      data.siteId ?? null,
    );
    if (existing) {
      await this.db
        .update(supplierItemPurchasingData)
        .set({
          leadTimeDays: data.leadTimeDays,
          minOrderQuantity: data.minOrderQuantity,
          orderMultiple: data.orderMultiple,
          underDeliveryTolerancePct: data.underDeliveryTolerancePct,
          overDeliveryTolerancePct: data.overDeliveryTolerancePct,
          unlimitedOverDelivery: data.unlimitedOverDelivery,
        })
        .where(eq(supplierItemPurchasingData.id, existing.id));
      return;
    }
    await this.db.insert(supplierItemPurchasingData).values(data);
  }

  // Returns the supplier items that hold purchasing data of their own in a purchasing org at a level: one site, or every
  // site
  async findItemIdsWithPurchasingData(
    supplierItemIds: string[],
    purchasingOrgId: string,
    siteId: string | null,
  ): Promise<string[]> {
    const rows = await this.db
      .select({ supplierItemId: supplierItemPurchasingData.supplierItemId })
      .from(supplierItemPurchasingData)
      .where(this.purchasingDataAt(supplierItemIds, purchasingOrgId, siteId));
    return rows.map((row) => row.supplierItemId);
  }

  // Updates the supplier items' own purchasing data in a purchasing org at a level: one site, or every site
  async updatePurchasingData(
    supplierItemIds: string[],
    purchasingOrgId: string,
    siteId: string | null,
    data: Pick<Partial<NewSupplierItemPurchasingData>, 'leadTimeDays' | 'minOrderQuantity' | 'orderMultiple'>,
  ): Promise<void> {
    if (supplierItemIds.length === 0) return;
    await this.db
      .update(supplierItemPurchasingData)
      .set(data)
      .where(this.purchasingDataAt(supplierItemIds, purchasingOrgId, siteId));
  }

  // Inserts purchasing data rows
  async insertPurchasingData(
    rows: (Pick<
      NewSupplierItemPurchasingData,
      'supplierItemId' | 'siteId' | 'leadTimeDays' | 'minOrderQuantity' | 'orderMultiple'
    > & {
      purchasingOrganizationId: string;
    })[],
  ): Promise<void> {
    if (rows.length === 0) return;
    await this.db.insert(supplierItemPurchasingData).values(rows);
  }

  // Deletes the supplier items' own purchasing data in a purchasing org at a level: one site, or every site
  async deletePurchasingData(supplierItemIds: string[], purchasingOrgId: string, siteId: string | null): Promise<void> {
    await this.db
      .delete(supplierItemPurchasingData)
      .where(this.purchasingDataAt(supplierItemIds, purchasingOrgId, siteId));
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

  // Returns the supplier's own items among the given ones, each with its inventory item
  findSupplierItemsOf(supplierId: string, ids: string[]): Promise<{ id: string; inventoryItemId: string }[]> {
    return this.db
      .select({ id: supplierItems.id, inventoryItemId: supplierItems.inventoryItemId })
      .from(supplierItems)
      .where(and(eq(supplierItems.supplierId, supplierId), inArray(supplierItems.id, ids)));
  }

  // Joins a supplier item to the sourcing rule in force at the site for its supplier and item, if any
  private sourcingRuleAt(siteId: string): SQL {
    return and(supplierItemsOfRule(), eq(inventoryItemSourcingRules.siteId, siteId), sourcingRuleInForce()) as SQL;
  }

  // Orders a supplier item's rows by its sourcing rule in force at the site: ruled first, by the item's order (blocked
  // after the allowed), then oldest
  private sourcingRulesFirst(): SQL[] {
    return [
      sql`${inventoryItemSourcingRules.id} is null`,
      asc(inventoryItemSourcingRules.sortKey),
      asc(supplierItems.createdAt),
    ];
  }

  // Matches the supplier items' own purchasing data rows in the request's purchasing org at a level
  private purchasingDataAt(supplierItemIds: string[], purchasingOrgId: string, siteId: string | null): SQL | undefined {
    return and(
      inArray(supplierItemPurchasingData.supplierItemId, supplierItemIds),
      eq(supplierItemPurchasingData.purchasingOrganizationId, purchasingOrgId),
      siteId ? eq(supplierItemPurchasingData.siteId, siteId) : isNull(supplierItemPurchasingData.siteId),
    );
  }

  // Counts the rows each of a supplier item's list tabs shows: the sites it is set up at and its prices, both as far as
  // the request can read them
}
