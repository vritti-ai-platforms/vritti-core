import { Injectable } from '@nestjs/common';
import {
  conditionDay,
  conditionValue,
  conditionValues,
  type FieldMap,
  type FilterCondition,
  FilterProcessor,
  isUuid,
  type SortCondition,
  timelineDays,
} from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import { and, eq, gte, inArray, isNull, lte, or, type SQL } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, NotFoundException, ValidationException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { CurrencyAmountDto, majorToMinor } from '@vritti/api-sdk/money';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { addDays, format, formatISO, parseISO, subDays } from 'date-fns';
import {
  type ContentPrice,
  type ContentPriceColumns,
  type NewSupplierItemPrice,
  NO_CONTENT_PRICE,
  overDecimals,
  type SupplierItemPrice,
  type SupplierPriceScale,
  type SupplierPriceSource,
  SupplierPriceSourceValues,
  supplierItemPrices,
} from '@/db/schema';
import { ItemSupplierPriceComparisonDto } from '../dto/entity/item-supplier-price-comparison.dto';
import { PriceTimelineRowDto, PriceTimelineSpanDto } from '../dto/entity/price-timeline.dto';
import { SupplierItemPriceDto } from '../dto/entity/supplier-item-price.dto';
import {
  type InventoryItemPriceHistoryDto,
  PriceHistoryLineDto,
  PriceWindowDto,
  SitePriceLineDto,
  type SupplierItemPriceHistoryDto,
} from '../dto/entity/supplier-item-price-history.dto';
import { type LastOrderRefDto, SupplierItemPriceInForceDto } from '../dto/entity/supplier-item-price-in-force.dto';
import type { AddSupplierItemPriceDto } from '../dto/request/add-supplier-item-price.dto';
import type { UpdateSupplierItemPriceDto } from '../dto/request/update-supplier-item-price.dto';
import { mostSpecificSpans } from '../price-timeline';
import { ItemSupplierPriceComparisonsRepository } from '../repositories/item-supplier-price-comparisons.repository';
import {
  type PriceTimelineAt,
  type PriceTimelineLineRow,
  type PriceTimelineOf,
  PriceTimelineRepository,
} from '../repositories/price-timeline.repository';
import {
  type ItemPriceAtSiteRow,
  type LastOrderPriceRow,
  type OrderCurrencies,
  type PriceAtSite,
  type PriceContext,
  type PriceInForceRow,
  type PriceScope,
  type PriceStartingOnRow,
  type PriceStratum,
  type PriceWithScales,
  type PriceWithScalesRow,
  type RankedPrice,
  SupplierItemPricesDomainRepository,
} from '../repositories/supplier-item-prices.repository';
import { type ScaleInput, storedScales } from './price-scales';

// One quoted line as it lands in a stratum, already resolved to the supplier's item
export interface QuotationPriceLine extends ContentPriceColumns {
  supplierItemId: string;
  itemLabel: string;
  currencyCode: string;
  unitPrice: bigint;
  mrpId: string | null;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
  // The quoted price's quantity breaks, which the posted price takes
  scales: SupplierPriceScale[];
}

// A price a quotation's posting wrote, with the one in force before it there
export interface PostedQuotationPrice {
  supplierItemId: string;
  siteId: string | null;
  mrpId: string | null;
  unitPrice: bigint;
  currencyCode: string;
  replaced: { unitPrice: bigint; currencyCode: string } | null;
}

// What a supplier item is priced at for an order line: the price in force with its quantity breaks, or — when it has
// none — what the site last ordered it at for that MRP, as SAP falls back to an info record's last purchase order;
// `lastOrder` then names the order
export type OrderLinePrice = Pick<
  SupplierItemPrice,
  'unitPrice' | 'contentUomId' | 'contentUnitPrice' | 'currencyCode' | 'schemeBuyQty' | 'schemeFreeQty'
> & {
  contentUomSymbol: string | null;
  scales: SupplierPriceScale[];
  lastOrder: LastOrderRefDto | null;
};

export interface AddSupplierItemPriceInput extends ContentPriceColumns {
  unitPrice: bigint;
  // One of the supplier's currencies
  currencyCode: string;
  schemeBuyQty?: number | null;
  schemeFreeQty?: number | null;
  scales?: SupplierPriceScale[];
  validFrom: string;
  validTo?: string | null;
  source?: SupplierPriceSource;
  note?: string | null;
}

export const MAX_CHARTED_SITES = 8;

type PriceSpan = Pick<PriceWindowDto, 'validFrom' | 'validTo'>;

// A chart draws at most this many suppliers, one colour each from the categorical palette
export const MAX_CHARTED_SUPPLIERS = 8;

// What the caller may do to a price beyond the rules for everyone: change or delete one that has taken effect
export type PriceChangeRights = { inForce?: boolean };

@Injectable()
export class SupplierItemPricesDomainService {
  // Field map for a price history's currency and the period it charts
  private static readonly PERIOD_FIELD: FieldMap = {
    currency: { column: supplierItemPrices.currencyCode, type: 'string' },
    period: {
      rangeExpression: (from, to) =>
        and(
          lte(supplierItemPrices.validFrom, to),
          or(isNull(supplierItemPrices.validTo), gte(supplierItemPrices.validTo, from)),
        ) as SQL,
      type: 'string',
    },
  };

  private static readonly ITEM_PRICE_HISTORY_FIELD_MAP: FieldMap = {
    ...SupplierItemPricesDomainService.PERIOD_FIELD,
    mrpIds: { column: supplierItemPrices.mrpId, type: 'string' },
  };

  private static readonly PRICE_HISTORY_FIELD_MAP: FieldMap = {
    ...SupplierItemPricesDomainService.PERIOD_FIELD,
  };

  // Cheapest effective price per primary unit first, then by supplier
  private static readonly COMPARISON_DEFAULT_SORT: SortCondition[] = [
    { field: 'effectivePricePerPrimary', direction: 'asc' },
    { field: 'supplierName', direction: 'asc' },
  ];

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly repository: SupplierItemPricesDomainRepository,
    private readonly comparisonsRepository: ItemSupplierPriceComparisonsRepository,
    private readonly timeline: PriceTimelineRepository,
  ) {}

  // Adds a validity-dated price of a purchasing organization, for all its sites or for one and for one MRP or any,
  // delimiting the open row of that stratum (SAP ME11)
  async addPrice(
    dto: AddSupplierItemPriceDto & { contentPrice: ContentPrice | null },
    scope: PriceScope,
  ): Promise<CreateResponseDto<SupplierItemPriceDto>> {
    const stratum: PriceStratum = { ...scope, mrpId: dto.mrpId ?? null };
    const context = await this.requirePriceContext(dto.supplierItemId);
    SupplierItemPricesDomainService.assertQuantitiesFit(context, dto);
    const currencies = await this.requireOrderCurrencies(context.supplierId, stratum.purchasingOrgId);
    SupplierItemPricesDomainService.assertSupplierCurrency(currencies, dto.unitPrice.currency, 'unitPrice');
    if (dto.mrpId) await this.assertMrpMatches(dto.mrpId, context, dto.unitPrice.currency);
    const data: AddSupplierItemPriceInput = {
      unitPrice: majorToMinor(dto.unitPrice.value, dto.unitPrice.currency, 'unitPrice'),
      currencyCode: dto.unitPrice.currency,
      ...SupplierItemPricesDomainService.contentColumns(dto.contentPrice),
      schemeBuyQty: dto.schemeBuyQty,
      schemeFreeQty: dto.schemeFreeQty,
      scales: SupplierItemPricesDomainService.scalesOf(dto.scales, dto.unitPrice.currency),
      validFrom: dto.validFrom,
      validTo: dto.validTo,
      note: dto.note,
    };
    const row = await this.applyPriceInsert(stratum, dto.supplierItemId, data);
    return {
      success: true,
      message: 'Price added successfully.',
      data: SupplierItemPriceDto.from({ ...row, contentUomSymbol: dto.contentPrice ? dto.contentPrice.symbol : null }),
    };
  }

  // Updates a price row — only the end date of one in force, unless the caller may change it; its MRP is part of what
  // the price is for, so it stays
  async updatePrice(
    dto: UpdateSupplierItemPriceDto & { contentPrice: ContentPrice | null },
    may: PriceChangeRights = {},
  ): Promise<SuccessResponseDto> {
    const existing = await this.repository.findPriceById(dto.id);
    if (!existing) throw new NotFoundException('Price not found.');
    SupplierItemPricesDomainService.assertNotFromQuotation(existing);

    if (dto.mrpId !== undefined && (dto.mrpId ?? null) !== existing.mrpId) {
      throw new BadRequestException({
        label: 'MRP Fixed',
        detail: "A price is for its MRP. Add a price for the other MRP instead of changing this one's.",
        errors: [{ field: 'mrpId', message: 'Fixed once the price is added' }],
      });
    }
    if (existing.mrpId && dto.unitPrice && dto.unitPrice.currency !== existing.currencyCode) {
      throw new BadRequestException({
        label: 'Currency Fixed',
        detail: `This price is for an MRP in ${existing.currencyCode}. Add a price in the other currency instead.`,
        errors: [{ field: 'unitPrice', message: `Must stay in ${existing.currencyCode}` }],
      });
    }
    const inForce = existing.validFrom <= SupplierItemPricesDomainService.today();
    const changesTerms =
      dto.unitPrice !== undefined ||
      dto.schemeBuyQty !== undefined ||
      dto.schemeFreeQty !== undefined ||
      dto.scales !== undefined;
    if (inForce && changesTerms && !may.inForce) {
      throw new BadRequestException({
        label: 'Price In Force',
        detail: 'This price has already taken effect. Add a new price from a date instead, or set an end date.',
      });
    }

    const update: Partial<NewSupplierItemPrice> = {};
    const context = await this.requirePriceContext(existing.supplierItemId);
    SupplierItemPricesDomainService.assertQuantitiesFit(context, dto);
    if (dto.unitPrice !== undefined) {
      SupplierItemPricesDomainService.assertSupplierCurrency(
        await this.requireOrderCurrencies(context.supplierId, existing.purchasingOrganizationId),
        dto.unitPrice.currency,
        'unitPrice',
      );
      update.unitPrice = majorToMinor(dto.unitPrice.value, dto.unitPrice.currency, 'unitPrice');
      update.currencyCode = dto.unitPrice.currency;
      Object.assign(update, SupplierItemPricesDomainService.contentColumns(dto.contentPrice));
    }
    SupplierItemPricesDomainService.assertBreaksPricedAlike(existing, dto);
    if (update.currencyCode && existing.mrpId) {
      await this.assertMrpMatches(existing.mrpId, context, update.currencyCode);
    }
    // Quantity breaks are in the price's currency, so a change of currency needs them given again
    const priceCurrency = update.currencyCode ? update.currencyCode : existing.currencyCode;
    const scales =
      dto.scales === undefined ? undefined : SupplierItemPricesDomainService.scalesOf(dto.scales, priceCurrency);
    if (scales === undefined && priceCurrency !== existing.currencyCode && existing.scales.length > 0) {
      throw new BadRequestException({
        label: 'Quantity Breaks In Another Currency',
        detail: `This price has quantity breaks in ${existing.currencyCode}. Give them again in ${priceCurrency}.`,
        errors: [{ field: 'scales', message: `Still in ${existing.currencyCode}` }],
      });
    }
    if (dto.schemeBuyQty !== undefined) update.schemeBuyQty = dto.schemeBuyQty;
    if (dto.schemeFreeQty !== undefined) update.schemeFreeQty = dto.schemeFreeQty;
    if (dto.validTo !== undefined) {
      if (dto.validTo && dto.validTo < existing.validFrom) {
        throw new BadRequestException({
          label: 'Invalid End Date',
          detail: 'The end date cannot be before the start date.',
          errors: [{ field: 'validTo', message: 'Before the start date' }],
        });
      }
      update.validTo = dto.validTo;
    }

    if (Object.keys(update).length === 0 && scales === undefined) {
      return { success: true, message: 'No changes to apply.' };
    }

    if (Object.keys(update).length > 0) await this.repository.updatePriceRow(dto.id, update);
    if (scales !== undefined) await this.repository.setScales(existing, scales);
    return { success: true, message: 'Price updated successfully.' };
  }

  // Writes a quotation's lines as QUOTATION prices of the purchasing organization, inside the caller's transaction, and
  // returns each with the price it replaced
  async postQuotationPrices(
    quotationId: string,
    scope: PriceScope,
    lines: QuotationPriceLine[],
    validity: { validFrom: string; validTo: string | null; note: string | null },
  ): Promise<PostedQuotationPrice[]> {
    const posted: PostedQuotationPrice[] = [];
    for (const line of lines) {
      const stratum: PriceStratum = { ...scope, mrpId: line.mrpId };
      const replaced = await this.findPricePaidBefore(line.supplierItemId, stratum, validity.validFrom);
      const row = await this.fitQuotationPrice(stratum, line, validity);
      await this.repository.updatePriceRow(row.id, { quotationId });
      posted.push({
        supplierItemId: line.supplierItemId,
        siteId: stratum.siteId,
        mrpId: stratum.mrpId,
        unitPrice: line.unitPrice,
        currencyCode: line.currencyCode,
        replaced: replaced ?? null,
      });
    }
    return posted;
  }

  // Returns the item and unit a supplier item is priced in
  async findPricedUnit(supplierItemId: string): Promise<{ inventoryItemId: string; uomId: string }> {
    const { inventoryItemId, uomId } = await this.requirePriceContext(supplierItemId);
    return { inventoryItemId, uomId };
  }

  // Returns the item and unit a price is for
  async findUnitOfPrice(id: string): Promise<{ inventoryItemId: string; uomId: string }> {
    const price = await this.repository.findPriceById(id);
    if (!price) throw new NotFoundException('Price not found.');
    return this.findPricedUnit(price.supplierItemId);
  }

  // Returns a single price row as a DTO, or null when it does not exist
  async findPriceById(id: string): Promise<SupplierItemPriceDto | null> {
    const row = await this.repository.findPriceById(id);
    return row ? SupplierItemPriceDto.from(row) : null;
  }

  // Returns one page of price lines at a site in a purchasing org — an inventory item's (every supplier's) or a
  // supplier's (every item's) — each with the price it pays over time: the most specific in force, an MRP's own before
  // the one for any MRP, the site's own before the one for all its sites. With an MRP in the table's context each
  // supplier item is one line, priced for that MRP; without, one line per MRP it has prices for, plus its line for any MRP
  async findPriceTimelineForTable(
    of: PriceTimelineOf,
    site: PriceAtSite,
    state: TableState,
  ): Promise<{ result: PriceTimelineRowDto[]; count: number }> {
    const shown = timelineDays(state.filters.context, SupplierItemPricesDomainService.today());
    const mrp = conditionValue(state.filters.context, 'mrp');
    const at: PriceTimelineAt = { ...site, mrpId: mrp && isUuid(mrp) ? mrp : null };
    const lines = this.timeline.linesAt(of, at, shown);
    const onAsOf = this.timeline.priceOnAsOf(lines, at, shown.asOf);
    const fieldMap = this.timeline.fieldMap(onAsOf);
    const { result, count } = await this.timeline.findForTable({
      lines,
      onAsOf,
      where: and(
        FilterProcessor.buildWhere(state.filters.panel, fieldMap),
        FilterProcessor.buildSearch(state.search, fieldMap),
      ),
      orderBy: this.timeline.order(onAsOf, state.sort[0]),
      limit: state.pagination.limit,
      offset: state.pagination.offset,
    });
    const prices = await this.timeline.findShownPrices(_.uniq(_.map(result, 'supplierItemId')), at, shown);
    const pricesByItem = _.groupBy(prices, 'supplierItemId');
    return {
      result: result.map((line) => {
        const ofItem = pricesByItem[line.supplierItemId] ?? [];
        // with an MRP in the context: that MRP's own before any MRP's, then the site's own before all its sites';
        // else a line's own MRP's prices, the site's own first
        return at.mrpId
          ? SupplierItemPricesDomainService.timelineRow(
              line,
              ofItem,
              (price) => (price.mrpId ? 0 : 2) + (price.siteId ? 0 : 1),
              shown.asOf,
            )
          : SupplierItemPricesDomainService.timelineRow(
              line,
              ofItem.filter((price) => price.mrpId === line.mrpId),
              (price) => (price.siteId ? 0 : 1),
              shown.asOf,
            );
      }),
      count,
    };
  }

  // Returns every supplier item's price standing for an inventory item at the context's site and day in the purchasing
  // org, cheapest per primary unit first, and no rows without a site, a day or a purchasing org
  async findItemPriceComparisonTable(
    inventoryItemId: string,
    state: TableState,
    purchasingOrgId: string | null,
  ): Promise<{ result: ItemSupplierPriceComparisonDto[]; count: number }> {
    const asOf = conditionDay(state.filters.context, 'asOf');
    if (!asOf || !purchasingOrgId || !state.filters.context.some((condition) => condition.field === 'site'))
      return { result: [], count: 0 };

    const standing = this.comparisonsRepository.standingOn(asOf, purchasingOrgId);
    const fieldMap = this.comparisonsRepository.fieldMap(standing);
    const sort = state.sort.length ? state.sort : SupplierItemPricesDomainService.COMPARISON_DEFAULT_SORT;
    const { limit = 20, offset = 0 } = state.pagination;

    const { result, count } = await this.comparisonsRepository.findForTable({
      inventoryItemId,
      standing,
      where: and(
        FilterProcessor.buildWhere(state.filters, fieldMap),
        FilterProcessor.buildSearch(state.search, fieldMap),
      ),
      orderBy: FilterProcessor.buildOrderBy(sort, fieldMap),
      limit,
      offset,
    });
    return { result: result.map((row) => ItemSupplierPriceComparisonDto.from(row)), count };
  }

  // Returns the price a site pays on the day (today when none is given) for each supplier's item of an inventory item in
  // one unit — the site's own in force, else the one for all sites, the later start winning between equals — keyed by
  // supplier in one read; one with none is left out
  async findPricesInForceBySupplier(
    inventoryItemId: string,
    uomId: string,
    at: PriceAtSite,
    supplierIds: string[],
    onDate?: string,
    quantity?: number,
  ): Promise<Map<string, SupplierItemPriceInForceDto>> {
    if (supplierIds.length === 0) return new Map();
    const rows = await this.repository.findPricesInForceAtSite(inventoryItemId, uomId, supplierIds, at, onDate);
    const bySupplier = new Map<string, PriceInForceRow>();
    for (const row of rows) {
      const kept = bySupplier.get(row.supplierId);
      if (!kept || SupplierItemPricesDomainService.overrides(row, kept)) bySupplier.set(row.supplierId, row);
    }
    return new Map(
      [...bySupplier].map(([supplierId, row]) => [supplierId, SupplierItemPriceInForceDto.from(row, quantity)]),
    );
  }

  // Resolves what a purchase order line of the supplier item is priced at: the price in force on the date — the site's
  // own, else the one for all sites — else what the site last ordered it at, or undefined when it never has
  async resolvePriceForOrderLine(
    supplierItemId: string,
    at: PriceAtSite,
    onDate: string,
  ): Promise<OrderLinePrice | undefined> {
    const inForce = await this.repository.resolvePrice(supplierItemId, at, onDate);
    if (inForce) return { ...inForce, lastOrder: null };
    const lastOrder = await this.repository.findLastOrderPrice(supplierItemId, at);
    return lastOrder ? { ...lastOrder, lastOrder: SupplierItemPricesDomainService.orderOf(lastOrder) } : undefined;
  }

  // Records the line a site last ordered a supplier item on in a purchasing organization, at the line's MRP or at
  // none, in the caller's transaction; an item with no price in force is then priced from it for that MRP
  recordLastOrder(order: {
    supplierItemId: string;
    purchasingOrganizationId: string;
    siteId: string;
    mrpId: string | null;
    purchaseOrderItemId: string;
  }): Promise<void> {
    return this.repository.setLastOrder(order);
  }

  // What the site last ordered each supplier's item of an inventory item in one unit at, for the MRP asked (the item's
  // current when none is) or at no MRP, by supplier, for the suppliers it has ordered it from so; a picker shows it
  // for a supplier with no price in force, naming the order
  async findLastOrderPricesBySupplier(
    inventoryItemId: string,
    uomId: string,
    at: PriceAtSite,
    supplierIds: string[],
    quantity?: number,
  ): Promise<Map<string, SupplierItemPriceInForceDto>> {
    if (supplierIds.length === 0) return new Map();
    const rows = await this.repository.findLastOrderPricesAtSite(inventoryItemId, uomId, supplierIds, at);
    // The order at the MRP asked before one at no MRP
    const bySupplier = new Map<string, LastOrderPriceRow>();
    for (const row of rows) {
      const kept = bySupplier.get(row.supplierId);
      if (!kept || row.mrpRank < kept.mrpRank) bySupplier.set(row.supplierId, row);
    }
    return new Map(
      [...bySupplier].map(([supplierId, row]) => [
        supplierId,
        SupplierItemPriceInForceDto.from(row, quantity, SupplierItemPricesDomainService.orderOf(row)),
      ]),
    );
  }

  // A supplier item's price history in one currency in a purchasing organization: a line per charted site with what it
  // pays — its own prices, and those for every site on the days its own leave uncovered. The context's sites are
  // charted (at most MAX_CHARTED_SITES), else every site of the purchasing organization; a site without a price in the
  // period draws no line
  async findPriceHistory(
    supplierItemId: string,
    context: FilterCondition[],
    at: { purchasingOrgId: string; siteIds: string[] },
  ): Promise<SupplierItemPriceHistoryDto> {
    await this.requirePriceContext(supplierItemId);
    const currency = conditionValue(context, 'currency') ?? null;
    if (!currency) return { currency, lines: [] };
    const chosen = conditionValues(context, 'sites').filter((siteId) => at.siteIds.includes(siteId));
    const siteIds = chosen.length > 0 ? chosen.slice(0, MAX_CHARTED_SITES) : at.siteIds;
    if (siteIds.length === 0) return { currency, lines: [] };
    const rows = await this.repository.findPriceHistory(
      supplierItemId,
      and(
        FilterProcessor.buildWhere(context, SupplierItemPricesDomainService.PRICE_HISTORY_FIELD_MAP),
        eq(supplierItemPrices.purchasingOrganizationId, at.purchasingOrgId),
        or(isNull(supplierItemPrices.siteId), inArray(supplierItemPrices.siteId, siteIds)),
      ),
    );
    const today = SupplierItemPricesDomainService.today();
    const lines = siteIds.flatMap((siteId) => {
      const paid = rows.filter((row) => row.siteId === null || row.siteId === siteId);
      const windows = SupplierItemPricesDomainService.paidWindows(paid, (row) => PriceWindowDto.from(row));
      return windows.length > 0 ? [SitePriceLineDto.forSite(siteId, windows, today)] : [];
    });
    return { currency, lines };
  }

  // An inventory item's price history at one site: a line per drawn supplier item in one currency and per one unit, where
  // `unitsPer` gives how many of that unit one of a supplier's unit holds — the caller owns unit conversion
  async findItemPriceHistoryAtSite(
    inventoryItemId: string,
    at: PriceAtSite,
    context: FilterCondition[],
    unitsPer: (uomId: string) => Promise<Decimal>,
  ): Promise<InventoryItemPriceHistoryDto> {
    const currency = conditionValue(context, 'currency') ?? null;
    if (!currency) return { currency, lines: [] };
    const where = FilterProcessor.buildWhere(context, SupplierItemPricesDomainService.ITEM_PRICE_HISTORY_FIELD_MAP);
    const priced = await this.repository.findItemPriceHistoryAtSite(inventoryItemId, at, where);

    const supplierIds = conditionValues(context, 'supplierIds');
    const charted = new Set(
      supplierIds.length
        ? supplierIds.slice(0, MAX_CHARTED_SUPPLIERS)
        : await this.defaultChartedSuppliers(inventoryItemId, priced, at.siteId),
    );
    const bySupplierItem = new Map<string, ItemPriceAtSiteRow[]>();
    for (const row of priced.filter((entry) => charted.has(entry.supplierId))) {
      const group = bySupplierItem.get(row.supplierItemId) ?? [];
      group.push(row);
      bySupplierItem.set(row.supplierItemId, group);
    }
    const itemsPerSupplier = new Map<string, number>();
    for (const [first] of bySupplierItem.values()) {
      itemsPerSupplier.set(first.supplierId, (itemsPerSupplier.get(first.supplierId) ?? 0) + 1);
    }

    const today = SupplierItemPricesDomainService.today();
    const lines: PriceHistoryLineDto[] = [];
    for (const [supplierItemId, group] of bySupplierItem) {
      const [first] = group;
      const factor = await unitsPer(first.uomId);
      // A supplier quoting the item in several units draws a line per unit, named by the unit it quotes
      const label =
        first.uomSymbol && (itemsPerSupplier.get(first.supplierId) ?? 0) > 1
          ? `${first.supplierName} (${first.uomSymbol})`
          : first.supplierName;
      lines.push(
        PriceHistoryLineDto.from(
          { id: supplierItemId, supplierId: first.supplierId, label },
          SupplierItemPricesDomainService.paidWindows(group, (row) =>
            PriceWindowDto.from(row, SupplierItemPricesDomainService.perPrimary(row.unitPrice, factor)),
          ),
          today,
        ),
      );
    }
    return { currency, lines };
  }

  // Returns the purchasing organization's prices of the supplier items starting on the date, with their site and MRP
  findPricesStartingOn(
    purchasingOrgId: string,
    supplierItemIds: string[],
    validFrom: string,
  ): Promise<PriceStartingOnRow[]> {
    return this.repository.findPricesStartingOn(purchasingOrgId, supplierItemIds, validFrom);
  }

  // Returns the sites a posted quotation's prices are for, none when they are for every site
  findQuotationSiteIds(quotationId: string): Promise<string[]> {
    return this.repository.findQuotationSiteIds(quotationId);
  }

  // The currencies the purchasing organization orders from the supplier in; none when the supplier is not enrolled there
  async findOrderCurrencyCodes(supplierId: string, purchasingOrgId: string): Promise<string[]> {
    return (await this.repository.findOrderCurrencies(supplierId, purchasingOrgId))?.currencyCodes ?? [];
  }

  // The order currency and every currency the purchasing organization orders from the supplier in, rejecting a supplier
  // not enrolled in it or one of our sites, which supplies by stock transfer
  async requireOrderCurrencyTerms(supplierId: string, purchasingOrgId: string): Promise<OrderCurrencies> {
    const currencies = await this.repository.findOrderCurrencies(supplierId, purchasingOrgId);
    if (!currencies) {
      throw new BadRequestException({
        label: 'Supplier Not Enrolled',
        detail: 'Enroll the supplier in this purchasing organization before pricing or quoting its items here.',
      });
    }
    if (!currencies.fromOwnSite) return currencies;
    throw new BadRequestException({
      label: 'Internal Supplier',
      detail:
        'This supplier is one of our sites; it supplies by stock transfer, so its items are neither priced nor quoted.',
      errors: [{ field: 'supplierId', message: 'One of our sites' }],
    });
  }

  // Deletes a scheduled price row — or one in force when the caller may — re-opening the contiguous prior row of its
  // stratum
  async deletePrice(id: string, may: PriceChangeRights = {}): Promise<SuccessResponseDto> {
    const existing = await this.repository.findPriceById(id);
    if (!existing) throw new NotFoundException('Price not found.');
    SupplierItemPricesDomainService.assertNotFromQuotation(existing);
    if (existing.validFrom <= SupplierItemPricesDomainService.today() && !may.inForce) {
      throw new BadRequestException({
        label: 'Price In Force',
        detail: 'Prices that have taken effect are kept as history. Set an end date instead of deleting.',
      });
    }

    const stratum = SupplierItemPricesDomainService.stratumOf(existing);
    await this.database.runInTransaction(async () => {
      const hasLater = await this.repository.hasLaterPrice(existing.supplierItemId, stratum, existing.validFrom);
      const prior = hasLater
        ? undefined
        : await this.repository.findContiguousPreviousPrice(existing.supplierItemId, stratum, existing.validFrom);
      await this.repository.deletePriceRow(id);
      if (prior) await this.repository.updatePriceRow(prior.id, { validTo: null });
    });

    return { success: true, message: 'Price removed successfully.' };
  }

  // Removes a quotation's prices as though it was never posted: its rows are deleted — in force or not — and the price
  // each one had closed is stretched back over the gap. Runs inside the caller's transaction.
  async removeQuotationPrices(quotationId: string): Promise<number> {
    const rows = await this.repository.findPricesByQuotation(quotationId);
    for (const row of rows) {
      const stratum = SupplierItemPricesDomainService.stratumOf(row);
      const prior = await this.repository.findContiguousPreviousPrice(row.supplierItemId, stratum, row.validFrom);
      const next = await this.repository.findNextPrice(row.supplierItemId, stratum, row.validFrom);
      await this.repository.deletePriceRow(row.id);
      if (prior) {
        await this.repository.updatePriceRow(prior.id, {
          validTo: next ? SupplierItemPricesDomainService.dayBefore(next.validFrom) : null,
        });
      }
    }
    return rows.length;
  }

  // Whether a price in force wins over the one kept so far: the one fitting the MRP better, then the site's own over the
  // one for all sites, else the later start
  private static overrides(row: PriceInForceRow, kept: PriceInForceRow): boolean {
    if (row.mrpRank !== kept.mrpRank) return row.mrpRank < kept.mrpRank;
    if (Boolean(row.siteId) !== Boolean(kept.siteId)) return Boolean(row.siteId);
    return row.validFrom > kept.validFrom;
  }

  // The stratum a price row belongs to
  private static stratumOf(row: SupplierItemPrice): PriceStratum {
    return { purchasingOrgId: row.purchasingOrganizationId, siteId: row.siteId, mrpId: row.mrpId };
  }

  // The windows a site pays on, ascending by start: layer by layer — the MRP's own prices before those for any MRP, the
  // site's own before those for all sites — each paid on the days no better layer covers
  private static paidWindows<T extends RankedPrice>(rows: T[], toWindow: (row: T) => PriceWindowDto): PriceWindowDto[] {
    const layerOf = (row: T) => row.mrpRank * 2 + (row.siteId ? 0 : 1);
    const layers = [...new Set(rows.map(layerOf))].sort((a, b) => a - b);
    const covered: PriceSpan[] = [];
    const paid: PriceWindowDto[] = [];
    for (const layer of layers) {
      const windows = rows.filter((row) => layerOf(row) === layer).map(toWindow);
      for (const window of windows) {
        for (const span of SupplierItemPricesDomainService.uncovered(window, covered)) {
          paid.push(Object.assign(new PriceWindowDto(), window, span));
        }
      }
      covered.push(...windows);
    }
    return paid.sort((a, b) => a.validFrom.localeCompare(b.validFrom));
  }

  // The parts of a span that none of the covering spans takes in
  private static uncovered(span: PriceSpan, covers: PriceSpan[]): PriceSpan[] {
    return covers.reduce<PriceSpan[]>(
      (parts, cover) => parts.flatMap((part) => SupplierItemPricesDomainService.without(part, cover)),
      [span],
    );
  }

  // A span less the days another takes in: itself when they do not meet, else what is left before and after it
  private static without(part: PriceSpan, cover: PriceSpan): PriceSpan[] {
    const endsBefore = cover.validTo !== null && cover.validTo < part.validFrom;
    const startsAfter = part.validTo !== null && part.validTo < cover.validFrom;
    if (endsBefore || startsAfter) return [part];
    const before =
      part.validFrom < cover.validFrom
        ? [{ validFrom: part.validFrom, validTo: SupplierItemPricesDomainService.dayBefore(cover.validFrom) }]
        : [];
    const after =
      cover.validTo !== null && (part.validTo === null || part.validTo > cover.validTo)
        ? [{ validFrom: SupplierItemPricesDomainService.dayAfter(cover.validTo), validTo: part.validTo }]
        : [];
    return [...before, ...after];
  }

  // Delimit core (SAP ME11): rejects a later-or-equal row in the stratum, closes the open row, inserts
  private async applyPriceInsert(
    stratum: PriceStratum,
    supplierItemId: string,
    data: AddSupplierItemPriceInput,
  ): Promise<PriceWithScales> {
    const conflict = await this.repository.hasPriceOnOrAfter(supplierItemId, stratum, data.validFrom);
    if (conflict) {
      throw new BadRequestException({
        label: 'Overlapping Price',
        detail: 'A price already exists on or after this start date. Remove or adjust it before adding a new one.',
        errors: [{ field: 'validFrom', message: 'A later price already exists' }],
      });
    }
    await this.repository.closeOpenPrice(supplierItemId, stratum, data.validFrom);
    const scales = data.scales ? data.scales : [];
    const row = await this.repository.create({
      purchasingOrganizationId: stratum.purchasingOrgId,
      siteId: stratum.siteId,
      supplierItemId,
      unitPrice: data.unitPrice,
      contentUomId: data.contentUomId,
      contentUnitPrice: data.contentUnitPrice,
      currencyCode: data.currencyCode,
      mrpId: stratum.mrpId,
      schemeBuyQty: data.schemeBuyQty,
      schemeFreeQty: data.schemeFreeQty,
      validFrom: data.validFrom,
      validTo: data.validTo,
      source: data.source,
      note: data.note,
    });
    await this.repository.setScales(row, scales);
    return { ...row, scales };
  }

  // The price the stratum paid on the day a new price takes over: its own, else, for a site, the price for every site
  private async findPricePaidBefore(
    supplierItemId: string,
    stratum: PriceStratum,
    date: string,
  ): Promise<{ unitPrice: bigint; currencyCode: string } | undefined> {
    const own = await this.repository.findPriceCovering(supplierItemId, stratum, date);
    if (own || stratum.siteId === null) return own;
    return this.repository.findPriceCovering(supplierItemId, { ...stratum, siteId: null }, date);
  }

  // Fits a quoted price into its timeline, ending the price in force before it and itself before the next one
  private async fitQuotationPrice(
    stratum: PriceStratum,
    line: QuotationPriceLine,
    validity: { validFrom: string; validTo: string | null; note: string | null },
  ): Promise<SupplierItemPrice> {
    if (await this.repository.hasPriceStartingOn(line.supplierItemId, stratum, validity.validFrom)) {
      throw new BadRequestException({
        label: 'Price Starts Same Day',
        detail: `${line.itemLabel} already has a price starting ${validity.validFrom}.`,
      });
    }
    const next = await this.repository.findNextPrice(line.supplierItemId, stratum, validity.validFrom);
    const endBeforeNext = next ? SupplierItemPricesDomainService.dayBefore(next.validFrom) : null;
    const validTo = SupplierItemPricesDomainService.earlierEnd(validity.validTo, endBeforeNext);
    await this.repository.closePriceCovering(line.supplierItemId, stratum, validity.validFrom);
    const row = await this.repository.create({
      purchasingOrganizationId: stratum.purchasingOrgId,
      siteId: stratum.siteId,
      supplierItemId: line.supplierItemId,
      unitPrice: line.unitPrice,
      contentUomId: line.contentUomId,
      contentUnitPrice: line.contentUnitPrice,
      currencyCode: line.currencyCode,
      mrpId: stratum.mrpId,
      schemeBuyQty: line.schemeBuyQty,
      schemeFreeQty: line.schemeFreeQty,
      validFrom: validity.validFrom,
      validTo,
      source: SupplierPriceSourceValues.QUOTATION,
      note: validity.note,
    });
    await this.repository.setScales(row, line.scales);
    return row;
  }

  // A price's columns for what it charges for the content, both empty for a price of the goods themselves
  private static contentColumns(contentPrice: ContentPrice | null): ContentPriceColumns {
    return contentPrice
      ? { contentUomId: contentPrice.uomId, contentUnitPrice: contentPrice.unitPrice }
      : NO_CONTENT_PRICE;
  }

  // Refuses leaving a price for the content with quantity breaks for the goods, or the other way round
  private static assertBreaksPricedAlike(
    existing: Pick<PriceWithScales, 'contentUnitPrice' | 'scales'>,
    dto: { unitPrice?: unknown; scales?: unknown[]; contentPrice: ContentPrice | null },
  ): void {
    const byContent = existing.contentUnitPrice !== null;
    const isBasisChange = dto.unitPrice !== undefined && (dto.contentPrice !== null) !== byContent;
    if (isBasisChange && dto.scales === undefined && existing.scales.length > 0) {
      throw new BadRequestException({
        label: 'Quantity Breaks Priced Differently',
        detail: 'The price and its quantity breaks are for the same thing. Give the breaks again with the new price.',
        errors: [{ field: 'scales', message: 'Give them again' }],
      });
    }
    if (byContent && dto.scales !== undefined && dto.scales.length > 0 && dto.unitPrice === undefined) {
      throw new BadRequestException({
        label: 'Price Required',
        detail: 'This price is for the content. Give it again with its quantity breaks.',
        errors: [{ field: 'unitPrice', message: 'Give it with the breaks' }],
      });
    }
  }

  // Returns the earlier of two end dates, an open end being the latest
  private static earlierEnd(a: string | null, b: string | null): string | null {
    if (a === null) return b;
    if (b === null) return a;
    return a < b ? a : b;
  }

  // Whether a price row already says what the order paid: same price, currency and scheme
  // The purchase order a last-order price comes from
  private static orderOf(row: LastOrderPriceRow): LastOrderRefDto {
    return { purchaseOrderId: row.purchaseOrderId, poNumber: row.poNumber, orderDate: row.orderDate };
  }

  // The quantity breaks entered for a price as it stores them, refusing ones that are wrong
  private static scalesOf(entered: ScaleInput[] | undefined, currencyCode: string): SupplierPriceScale[] {
    if (!entered) return [];
    const { scales, errors } = storedScales(entered, currencyCode);
    if (errors.length > 0) {
      throw new BadRequestException({
        label: 'Quantity Breaks Not Valid',
        detail:
          "Each quantity break starts at its own quantity above zero and has a price above zero in the price's currency.",
        errors,
      });
    }
    return scales;
  }

  // The currencies the purchasing organization orders from the supplier in, rejecting a supplier not enrolled in it
  private async requireOrderCurrencies(supplierId: string, purchasingOrgId: string): Promise<string[]> {
    return (await this.requireOrderCurrencyTerms(supplierId, purchasingOrgId)).currencyCodes;
  }

  // A price is in one of the currencies the purchasing organization orders from its supplier in
  private static assertSupplierCurrency(supplierCurrencies: string[], currencyCode: string, field: string): void {
    if (!supplierCurrencies.includes(currencyCode)) {
      throw new BadRequestException({
        label: 'Currency Not Accepted',
        detail: `This supplier trades in ${supplierCurrencies.join(', ')}, not ${currencyCode}.`,
        errors: [{ field, message: "Not one of the supplier's currencies" }],
      });
    }
  }

  // Refuses scheme quantities and quantity breaks with more decimals than the supplier item's unit takes
  private static assertQuantitiesFit(
    { uomSymbol, uomDecimals }: PriceContext,
    entered: Pick<UpdateSupplierItemPriceDto, 'schemeBuyQty' | 'schemeFreeQty' | 'scales'>,
  ): void {
    const errors = overDecimals(
      [
        { field: 'schemeBuyQty', quantity: entered.schemeBuyQty },
        { field: 'schemeFreeQty', quantity: entered.schemeFreeQty },
        ...(entered.scales ?? []).map((scale, index) => ({
          field: `scales.${index}.fromQty`,
          quantity: scale.fromQty,
        })),
      ],
      { symbol: uomSymbol, decimals: uomDecimals },
    );
    if (errors.length > 0) throw new ValidationException({ label: 'Too Many Decimals', errors });
  }

  private async requirePriceContext(supplierItemId: string): Promise<PriceContext> {
    const context = await this.repository.findPriceContext(supplierItemId);
    if (!context) throw new NotFoundException('Supplier item not found.');
    return context;
  }

  // An MRP on a price is the item's, printed for the supplier item's unit and in the price's currency
  private async assertMrpMatches(mrpId: string, context: PriceContext, currencyCode: string): Promise<void> {
    const mrp = await this.repository.findMrp(mrpId);
    if (
      !mrp ||
      mrp.inventoryItemId !== context.inventoryItemId ||
      mrp.uomId !== context.uomId ||
      mrp.currencyCode !== currencyCode
    ) {
      throw new BadRequestException({
        label: 'Invalid MRP',
        detail: "The MRP must belong to this item, in the supplier item's unit and the price's currency.",
        errors: [{ field: 'mrpId', message: 'Not an MRP of this item' }],
      });
    }
  }

  // Prices a quotation posted change only through the quotation, so they always match it
  private static assertNotFromQuotation(price: SupplierItemPrice): void {
    if (!price.quotationId) return;
    throw new BadRequestException({
      label: 'Quotation Price',
      detail: 'This price was posted by a quotation. Change the quotation or remove its posting instead.',
    });
  }

  // The suppliers a chart starts with when none are picked: those preferred at the site, then the most recently
  // priced, up to MAX_CHARTED_SUPPLIERS
  private async defaultChartedSuppliers(
    inventoryItemId: string,
    rows: ItemPriceAtSiteRow[],
    siteId: string,
  ): Promise<string[]> {
    const preferred = new Set(await this.repository.findPreferredSupplierItemIdsAtSite(inventoryItemId, siteId));
    const latest = new Map<string, { preferred: boolean; validFrom: string }>();
    for (const row of rows) {
      const seen = latest.get(row.supplierId);
      latest.set(row.supplierId, {
        preferred: (seen?.preferred ?? false) || preferred.has(row.supplierItemId),
        validFrom: seen && seen.validFrom > row.validFrom ? seen.validFrom : row.validFrom,
      });
    }
    return [...latest]
      .sort(([, a], [, b]) => Number(b.preferred) - Number(a.preferred) || b.validFrom.localeCompare(a.validFrom))
      .slice(0, MAX_CHARTED_SUPPLIERS)
      .map(([supplierId]) => supplierId);
  }

  // An amount per the item's primary unit, given how many primary units one quoted unit holds
  private static perPrimary(amount: bigint, factor: Decimal): bigint {
    return factor.lte(0)
      ? amount
      : BigInt(new Decimal(amount.toString()).dividedBy(factor).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0));
  }

  // The ISO calendar day before the given one
  private static dayBefore(isoDate: string): string {
    return format(subDays(parseISO(isoDate), 1), 'yyyy-MM-dd');
  }

  // The ISO calendar day after the given one
  private static dayAfter(isoDate: string): string {
    return format(addDays(parseISO(isoDate), 1), 'yyyy-MM-dd');
  }

  // Today's date as an ISO calendar day (YYYY-MM-DD) for a new price's start
  private static today(): string {
    return formatISO(new Date(), { representation: 'date' });
  }

  // One price line: its prices placed by how specific each is, and the one it pays on the as-of day
  private static timelineRow(
    line: PriceTimelineLineRow,
    prices: PriceWithScalesRow[],
    rank: (price: SupplierItemPrice) => number,
    asOf: string,
  ): PriceTimelineRowDto {
    const byId = _.keyBy(prices, 'id');
    const spans = mostSpecificSpans(
      prices.map((price) => ({ id: price.id, validFrom: price.validFrom, validTo: price.validTo, rank: rank(price) })),
    ).map((span) => PriceTimelineSpanDto.from(span, byId[span.priceId]));
    const onAsOf = spans.find((span) => span.from <= asOf && (span.to === null || span.to >= asOf));
    const row = new PriceTimelineRowDto();
    row.key = line.mrpId ? `${line.supplierItemId}:${line.mrpId}` : line.supplierItemId;
    row.supplierItemId = line.supplierItemId;
    row.inventoryItemId = line.inventoryItemId;
    row.inventoryItemName = line.inventoryItemName;
    row.supplierId = line.supplierId;
    row.supplierName = line.supplierName;
    row.supplierCode = line.supplierCode;
    row.supplierItemCode = line.supplierItemCode;
    row.uomId = line.uomId;
    row.uomSymbol = line.uomSymbol;
    row.mrpId = line.mrpId;
    row.mrp =
      line.mrpAmount != null && line.mrpCurrencyCode
        ? CurrencyAmountDto.from(line.mrpAmount, line.mrpCurrencyCode)
        : null;
    row.priceOnAsOf = onAsOf?.unitPrice ?? null;
    row.spans = spans;
    return row;
  }
}
