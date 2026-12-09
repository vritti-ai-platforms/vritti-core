import { Injectable } from '@nestjs/common';
import {
  conditionValue,
  conditionValues,
  type FieldMap,
  type FilterCondition,
  FilterProcessor,
  type SortCondition,
} from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import { and, eq, gte, isNull, lte, or, type SQL } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { majorToMinor } from '@vritti/api-sdk/money';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { addDays, format, isMatch, parseISO, subDays } from 'date-fns';
import {
  inventoryItems,
  type NewSupplierItemPrice,
  parties,
  type SupplierItemPrice,
  type SupplierPriceSource,
  SupplierPriceSourceValues,
  supplierItemPrices,
  suppliers,
  uom,
} from '@/db/schema';
import { ItemSupplierPriceComparisonDto } from '../dto/entity/item-supplier-price-comparison.dto';
import { ItemSupplierPriceDto, SupplierItemPriceDto, SupplierPriceDto } from '../dto/entity/supplier-item-price.dto';
import {
  type InventoryItemPriceHistoryDto,
  PriceHistoryLineDto,
  PriceTimelineDto,
  PriceWindowDto,
  type SupplierItemPriceHistoryDto,
} from '../dto/entity/supplier-item-price-history.dto';
import { SupplierItemPriceInForceDto } from '../dto/entity/supplier-item-price-in-force.dto';
import type { AddSupplierItemPriceDto } from '../dto/request/add-supplier-item-price.dto';
import type { UpdateSupplierItemPriceDto } from '../dto/request/update-supplier-item-price.dto';
import { ItemSupplierPriceComparisonsRepository } from '../repositories/item-supplier-price-comparisons.repository';
import {
  type ItemPriceAtSiteRow,
  type OrderCurrencies,
  type PriceAtSite,
  type PriceContext,
  type PriceInForceRow,
  type PriceScope,
  type PriceStratum,
  type RankedPrice,
  SupplierItemPricesDomainRepository,
} from '../repositories/supplier-item-prices.repository';

// One quoted line as it lands in a stratum, already resolved to the supplier's item
export interface QuotationPriceLine {
  supplierItemId: string;
  currencyCode: string;
  unitPrice: bigint;
  mrpId: string | null;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
}

export interface OrderedPrice {
  unitPrice: bigint;
  currencyCode: string;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
  mrpId?: string | null;
  orderDate: string;
  poNumber: string;
}

export interface AddSupplierItemPriceInput {
  unitPrice: bigint;
  // One of the supplier's currencies
  currencyCode: string;
  schemeBuyQty?: number | null;
  schemeFreeQty?: number | null;
  validFrom: string;
  validTo?: string | null;
  source?: SupplierPriceSource;
  note?: string | null;
}

export interface PriceHistoryOptions {
  purchasingOrgId?: string;
}

type PriceSpan = Pick<PriceWindowDto, 'validFrom' | 'validTo'>;

// A chart draws at most this many suppliers, one colour each from the categorical palette
export const MAX_CHARTED_SUPPLIERS = 8;

@Injectable()
export class SupplierItemPricesDomainService {
  // Field map for the supplier item price timeline table
  private static readonly PRICE_FIELD_MAP: FieldMap = {
    supplierItemId: { column: supplierItemPrices.supplierItemId, type: 'string' },
    inventoryItemName: { column: inventoryItems.name, type: 'string' },
    unitPrice: { column: supplierItemPrices.unitPrice, type: 'number' },
    validFrom: { column: supplierItemPrices.validFrom, type: 'string' },
    validTo: { column: supplierItemPrices.validTo, type: 'string' },
    source: { column: supplierItemPrices.source, type: 'string' },
  };

  // Field map for an inventory item's prices from every supplier at a site
  private static readonly ITEM_PRICE_FIELD_MAP: FieldMap = {
    ...SupplierItemPricesDomainService.PRICE_FIELD_MAP,
    supplierName: { column: parties.displayName, type: 'string' },
    supplierCode: { column: suppliers.code, type: 'string' },
    uomSymbol: { column: uom.symbol, type: 'string' },
  };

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
  ) {}

  // Adds a validity-dated price of a purchasing organization, for all its sites or for one and for one MRP or any,
  // delimiting the open row of that stratum (SAP ME11)
  async addPrice(dto: AddSupplierItemPriceDto, scope: PriceScope): Promise<CreateResponseDto<SupplierItemPriceDto>> {
    const stratum: PriceStratum = { ...scope, mrpId: dto.mrpId ?? null };
    const context = await this.requirePriceContext(dto.supplierItemId);
    const currencies = await this.requireOrderCurrencies(context.supplierId, stratum.purchasingOrgId);
    SupplierItemPricesDomainService.assertSupplierCurrency(currencies, dto.unitPrice.currency, 'unitPrice');
    if (dto.mrpId) await this.assertMrpMatches(dto.mrpId, context, dto.unitPrice.currency);
    const data: AddSupplierItemPriceInput = {
      unitPrice: majorToMinor(dto.unitPrice.value, dto.unitPrice.currency, 'unitPrice'),
      currencyCode: dto.unitPrice.currency,
      schemeBuyQty: dto.schemeBuyQty,
      schemeFreeQty: dto.schemeFreeQty,
      validFrom: dto.validFrom,
      validTo: dto.validTo,
      note: dto.note,
    };
    const row = await this.applyPriceInsert(stratum, dto.supplierItemId, data);
    return { success: true, message: 'Price added successfully.', data: SupplierItemPriceDto.from(row) };
  }

  // Updates a price row — only the end date of one in force; its MRP is part of what the price is for, so it stays
  async updatePrice(dto: UpdateSupplierItemPriceDto): Promise<SuccessResponseDto> {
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
      dto.unitPrice !== undefined || dto.schemeBuyQty !== undefined || dto.schemeFreeQty !== undefined;
    if (inForce && changesTerms) {
      throw new BadRequestException({
        label: 'Price In Force',
        detail: 'This price has already taken effect. Add a new price from a date instead, or set an end date.',
      });
    }

    const update: Partial<NewSupplierItemPrice> = {};
    const context = await this.requirePriceContext(existing.supplierItemId);
    if (dto.unitPrice !== undefined) {
      SupplierItemPricesDomainService.assertSupplierCurrency(
        await this.requireOrderCurrencies(context.supplierId, existing.purchasingOrganizationId),
        dto.unitPrice.currency,
        'unitPrice',
      );
      update.unitPrice = majorToMinor(dto.unitPrice.value, dto.unitPrice.currency, 'unitPrice');
      update.currencyCode = dto.unitPrice.currency;
    }
    if (update.currencyCode && existing.mrpId) {
      await this.assertMrpMatches(existing.mrpId, context, update.currencyCode);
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

    if (Object.keys(update).length === 0) {
      return { success: true, message: 'No changes to apply.' };
    }

    await this.repository.updatePriceRow(dto.id, update);
    return { success: true, message: 'Price updated successfully.' };
  }

  // Writes a quotation's lines as QUOTATION prices of the purchasing organization, inside the caller's transaction
  async postQuotationPrices(
    quotationId: string,
    scope: PriceScope,
    lines: QuotationPriceLine[],
    validity: { validFrom: string; validTo: string | null; note: string | null },
  ): Promise<number> {
    for (const line of lines) {
      const row = await this.applyPriceInsert({ ...scope, mrpId: line.mrpId }, line.supplierItemId, {
        unitPrice: line.unitPrice,
        currencyCode: line.currencyCode,
        schemeBuyQty: line.schemeBuyQty,
        schemeFreeQty: line.schemeFreeQty,
        validFrom: validity.validFrom,
        validTo: validity.validTo,
        source: SupplierPriceSourceValues.QUOTATION,
        note: validity.note,
      });
      await this.repository.updatePriceRow(row.id, { quotationId });
    }
    return lines.length;
  }

  // Records what a sent purchase order paid as the price of the supplier item from the order date, inside the caller's
  // transaction, for the MRP its line names (else the MRP of the price in force): the site's own price when it has one in
  // force then, else the purchasing organization's for all its sites; leaves prices alone when that stratum has one starting on or after the date (a quotation's, say) or the price
  // in force there is the same. Returns whether it wrote one
  async recordOrderPrice(
    supplierItemId: string,
    at: { purchasingOrgId: string; siteId: string },
    order: OrderedPrice,
  ): Promise<boolean> {
    const current = await this.repository.resolvePrice(supplierItemId, { ...at, mrpId: order.mrpId }, order.orderDate);
    const stratum: PriceStratum = {
      purchasingOrgId: at.purchasingOrgId,
      siteId: current?.siteId ?? null,
      mrpId: order.mrpId ?? current?.mrpId ?? null,
    };
    if (await this.repository.hasPriceOnOrAfter(supplierItemId, stratum, order.orderDate)) return false;
    if (current && current.mrpId === stratum.mrpId && SupplierItemPricesDomainService.isSamePrice(current, order)) {
      return false;
    }
    await this.applyPriceInsert(stratum, supplierItemId, {
      unitPrice: order.unitPrice,
      currencyCode: order.currencyCode,
      schemeBuyQty: order.schemeBuyQty,
      schemeFreeQty: order.schemeFreeQty,
      validFrom: order.orderDate,
      source: SupplierPriceSourceValues.PURCHASE_ORDER,
      note: `From ${order.poNumber}`,
    });
    return true;
  }

  // Returns a single price row as a DTO, or null when it does not exist
  async findPriceById(id: string): Promise<SupplierItemPriceDto | null> {
    const row = await this.repository.findPriceById(id);
    return row ? SupplierItemPriceDto.from(row) : null;
  }

  // Returns the paginated prices of a supplier's items — narrowed to one by the supplierItemId context filter — as a site
  // reads them when the table's context names one: its own prices and those for all sites (of the named purchasing
  // organization when one is given); without one, every price RLS shows
  async findPricesForTable(
    supplierId: string,
    state: TableState,
    purchasingOrgId?: string,
  ): Promise<{ result: SupplierPriceDto[]; count: number }> {
    // The context site is read as "what this site pays", not as an exact match that would hide the purchasing
    // organization's prices
    const contextSite = state.filters.context.find((condition) => condition.field === 'site')?.value;
    const reading: PriceAtSite | undefined =
      typeof contextSite === 'string' ? { siteId: contextSite, purchasingOrgId } : undefined;
    const filters = {
      ...state.filters,
      context: state.filters.context.filter((condition) => condition.field !== 'site'),
    };
    const filterWhere = FilterProcessor.buildWhere(filters, SupplierItemPricesDomainService.PRICE_FIELD_MAP);
    const searchWhere = FilterProcessor.buildSearch(state.search, SupplierItemPricesDomainService.PRICE_FIELD_MAP);
    const where = and(filterWhere, searchWhere) || undefined;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, SupplierItemPricesDomainService.PRICE_FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;

    const { result, count } = await this.repository.findPricesForTable(supplierId, reading, {
      where,
      orderBy,
      limit,
      offset,
    });
    return { result: result.map((row) => SupplierPriceDto.fromSupplierRow(row)), count };
  }

  // Returns the paginated prices of every supplier for an inventory item at one site: its own and those for all sites
  async findItemPricesAtSiteForTable(
    inventoryItemId: string,
    at: PriceAtSite,
    state: TableState,
  ): Promise<{ result: ItemSupplierPriceDto[]; count: number }> {
    const fieldMap = SupplierItemPricesDomainService.ITEM_PRICE_FIELD_MAP;
    const where =
      and(FilterProcessor.buildWhere(state.filters, fieldMap), FilterProcessor.buildSearch(state.search, fieldMap)) ||
      undefined;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, fieldMap);
    const { limit = 20, offset = 0 } = state.pagination;

    const { result, count } = await this.repository.findItemPricesAtSiteForTable(inventoryItemId, at, {
      where,
      orderBy,
      limit,
      offset,
    });
    return { result: result.map((row) => ItemSupplierPriceDto.fromItemRow(row)), count };
  }

  // Returns every supplier item's price standing for an inventory item at the context's site and day, cheapest per primary
  // unit first, and no rows without both
  async findItemPriceComparisonTable(
    inventoryItemId: string,
    state: TableState,
  ): Promise<{ result: ItemSupplierPriceComparisonDto[]; count: number }> {
    const day = state.filters.context.find((condition) => condition.field === 'asOf');
    const asOf =
      day?.operator === 'equals' && typeof day.value === 'string' && isMatch(day.value, 'yyyy-MM-dd')
        ? day.value
        : null;
    if (!asOf || !state.filters.context.some((condition) => condition.field === 'site'))
      return { result: [], count: 0 };

    const standing = this.comparisonsRepository.standingOn(asOf);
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

  // Returns the price a site pays today for each supplier's item of an inventory item in one unit — the site's own in
  // force, else the one for all sites, the later start winning between equals — keyed by supplier in one read; one with
  // none is left out
  async findPricesInForceBySupplier(
    inventoryItemId: string,
    uomId: string,
    at: PriceAtSite,
    supplierIds: string[],
  ): Promise<Map<string, SupplierItemPriceInForceDto>> {
    if (supplierIds.length === 0) return new Map();
    const rows = await this.repository.findPricesInForceAtSite(inventoryItemId, uomId, supplierIds, at);
    const bySupplier = new Map<string, PriceInForceRow>();
    for (const row of rows) {
      const kept = bySupplier.get(row.supplierId);
      if (!kept || SupplierItemPricesDomainService.overrides(row, kept)) bySupplier.set(row.supplierId, row);
    }
    return new Map([...bySupplier].map(([supplierId, row]) => [supplierId, SupplierItemPriceInForceDto.from(row)]));
  }

  // Resolves the price row a purchase order line defaults its scheme from: the site's own in force on the date, else the
  // one for all sites, or undefined when unpriced
  resolvePriceForOrderLine(
    supplierItemId: string,
    at: PriceAtSite,
    onDate: string,
  ): Promise<SupplierItemPrice | undefined> {
    return this.repository.resolvePrice(supplierItemId, at, onDate);
  }

  // A supplier item's price windows within a date range in one currency — the named purchasing organization's when given
  // — for all sites, or what the site in the context pays, with the price in force, the one it replaced and the next
  // scheduled; unpaged, for charts
  async findPriceHistory(
    supplierItemId: string,
    context: FilterCondition[],
    options: PriceHistoryOptions = {},
  ): Promise<SupplierItemPriceHistoryDto> {
    await this.requirePriceContext(supplierItemId);
    const currency = conditionValue(context, 'currency') ?? null;
    if (!currency) return { currency, timeline: null };
    const siteId = conditionValue(context, 'site');
    const where = and(
      FilterProcessor.buildWhere(context, SupplierItemPricesDomainService.PRICE_HISTORY_FIELD_MAP),
      options.purchasingOrgId ? eq(supplierItemPrices.purchasingOrganizationId, options.purchasingOrgId) : undefined,
      siteId
        ? or(isNull(supplierItemPrices.siteId), eq(supplierItemPrices.siteId, siteId))
        : isNull(supplierItemPrices.siteId),
    );
    const windows = SupplierItemPricesDomainService.paidWindows(
      await this.repository.findPriceHistory(supplierItemId, where),
      (row) => PriceWindowDto.from(row),
    );
    return {
      currency,
      timeline: windows.length ? PriceTimelineDto.from(windows, SupplierItemPricesDomainService.today()) : null,
    };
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

  // The currencies the purchasing organization orders from the supplier in; none when the supplier is not enrolled there
  async findOrderCurrencyCodes(supplierId: string, purchasingOrgId: string): Promise<string[]> {
    return (await this.repository.findOrderCurrencies(supplierId, purchasingOrgId))?.currencyCodes ?? [];
  }

  // The order currency and every currency the purchasing organization orders from the supplier in, rejecting a supplier
  // not enrolled in it
  async requireOrderCurrencyTerms(supplierId: string, purchasingOrgId: string): Promise<OrderCurrencies> {
    const currencies = await this.repository.findOrderCurrencies(supplierId, purchasingOrgId);
    if (currencies) return currencies;
    throw new BadRequestException({
      label: 'Supplier Not Enrolled',
      detail: 'Enroll the supplier in this purchasing organization before pricing or quoting its items here.',
    });
  }

  // Deletes a future price row, re-opening the contiguous prior row of its stratum
  async deletePrice(id: string): Promise<SuccessResponseDto> {
    const existing = await this.repository.findPriceById(id);
    if (!existing) throw new NotFoundException('Price not found.');
    SupplierItemPricesDomainService.assertNotFromQuotation(existing);
    if (existing.validFrom <= SupplierItemPricesDomainService.today()) {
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
  ): Promise<SupplierItemPrice> {
    const conflict = await this.repository.hasPriceOnOrAfter(supplierItemId, stratum, data.validFrom);
    if (conflict) {
      throw new BadRequestException({
        label: 'Overlapping Price',
        detail: 'A price already exists on or after this start date. Remove or adjust it before adding a new one.',
        errors: [{ field: 'validFrom', message: 'A later price already exists' }],
      });
    }
    await this.repository.closeOpenPrice(supplierItemId, stratum, data.validFrom);
    return this.repository.create({
      purchasingOrganizationId: stratum.purchasingOrgId,
      siteId: stratum.siteId,
      supplierItemId,
      unitPrice: data.unitPrice,
      currencyCode: data.currencyCode,
      mrpId: stratum.mrpId,
      schemeBuyQty: data.schemeBuyQty,
      schemeFreeQty: data.schemeFreeQty,
      validFrom: data.validFrom,
      validTo: data.validTo,
      source: data.source,
      note: data.note,
    });
  }

  // Whether a price row already says what the order paid: same price, currency and scheme
  private static isSamePrice(row: SupplierItemPrice, order: OrderedPrice): boolean {
    return (
      row.unitPrice === order.unitPrice &&
      row.currencyCode === order.currencyCode &&
      row.schemeBuyQty === order.schemeBuyQty &&
      row.schemeFreeQty === order.schemeFreeQty
    );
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
    return new Date().toISOString().slice(0, 10);
  }
}
