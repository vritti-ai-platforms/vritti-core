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
import { isMatch } from 'date-fns';
import {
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
import { ItemSupplierPriceDto, SupplierItemPriceDto } from '../dto/entity/supplier-item-price.dto';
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
  type PriceStratum,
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
  taxInclusive: boolean;
}

export interface OrderedPrice {
  unitPrice: bigint;
  currencyCode: string;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
  orderDate: string;
  poNumber: string;
}

export interface AddSupplierItemPriceInput {
  unitPrice: bigint;
  // One of the supplier's currencies
  currencyCode: string;
  mrpId?: string | null;
  schemeBuyQty?: number | null;
  schemeFreeQty?: number | null;
  taxInclusive?: boolean;
  validFrom: string;
  validTo?: string | null;
  source?: SupplierPriceSource;
  note?: string | null;
}

export interface PriceHistoryOptions {
  purchasingOrgId?: string;
}

// A chart draws at most this many suppliers, one colour each from the categorical palette
export const MAX_CHARTED_SUPPLIERS = 8;

@Injectable()
export class SupplierItemPricesDomainService {
  // Field map for the supplier item price timeline table
  private static readonly PRICE_FIELD_MAP: FieldMap = {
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

  // Adds a validity-dated price of a purchasing organization, delimiting its open row (SAP ME11)
  async addPrice(
    dto: AddSupplierItemPriceDto,
    purchasingOrgId: string,
  ): Promise<CreateResponseDto<SupplierItemPriceDto>> {
    const context = await this.requirePriceContext(dto.supplierItemId);
    const currencies = await this.requireOrderCurrencies(context.supplierId, purchasingOrgId);
    SupplierItemPricesDomainService.assertSupplierCurrency(currencies, dto.unitPrice.currency, 'unitPrice');
    if (dto.mrpId) await this.assertMrpMatches(dto.mrpId, context, dto.unitPrice.currency);
    const data: AddSupplierItemPriceInput = {
      unitPrice: majorToMinor(dto.unitPrice.value, dto.unitPrice.currency, 'unitPrice'),
      currencyCode: dto.unitPrice.currency,
      mrpId: dto.mrpId,
      schemeBuyQty: dto.schemeBuyQty,
      schemeFreeQty: dto.schemeFreeQty,
      taxInclusive: dto.taxInclusive,
      validFrom: dto.validFrom,
      validTo: dto.validTo,
      note: dto.note,
    };
    const row = await this.applyPriceInsert({ purchasingOrgId }, dto.supplierItemId, data);
    return { success: true, message: 'Price added successfully.', data: SupplierItemPriceDto.from(row) };
  }

  // Updates a price row — only the end date of one in force
  async updatePrice(dto: UpdateSupplierItemPriceDto): Promise<SuccessResponseDto> {
    const existing = await this.repository.findPriceById(dto.id);
    if (!existing) throw new NotFoundException('Price not found.');
    SupplierItemPricesDomainService.assertNotFromQuotation(existing);

    const inForce = existing.validFrom <= SupplierItemPricesDomainService.today();
    const changesTerms =
      dto.unitPrice !== undefined ||
      dto.schemeBuyQty !== undefined ||
      dto.schemeFreeQty !== undefined ||
      dto.taxInclusive !== undefined ||
      dto.mrpId !== undefined;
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
    const currencyCode = update.currencyCode ?? existing.currencyCode;
    if (dto.mrpId !== undefined) {
      if (dto.mrpId) await this.assertMrpMatches(dto.mrpId, context, currencyCode);
      update.mrpId = dto.mrpId;
    } else if (update.currencyCode && existing.mrpId) {
      await this.assertMrpMatches(existing.mrpId, context, currencyCode);
    }
    if (dto.schemeBuyQty !== undefined) update.schemeBuyQty = dto.schemeBuyQty;
    if (dto.schemeFreeQty !== undefined) update.schemeFreeQty = dto.schemeFreeQty;
    if (dto.taxInclusive !== undefined) update.taxInclusive = dto.taxInclusive;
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
    stratum: PriceStratum,
    lines: QuotationPriceLine[],
    validity: { validFrom: string; validTo: string | null; note: string | null },
  ): Promise<number> {
    for (const line of lines) {
      const row = await this.applyPriceInsert(stratum, line.supplierItemId, {
        unitPrice: line.unitPrice,
        currencyCode: line.currencyCode,
        mrpId: line.mrpId,
        schemeBuyQty: line.schemeBuyQty,
        schemeFreeQty: line.schemeFreeQty,
        taxInclusive: line.taxInclusive,
        validFrom: validity.validFrom,
        validTo: validity.validTo,
        source: SupplierPriceSourceValues.QUOTATION,
        note: validity.note,
      });
      await this.repository.updatePriceRow(row.id, { quotationId });
    }
    return lines.length;
  }

  // Records what a sent purchase order paid as the purchasing organization's price of the supplier item from the order
  // date, inside the caller's transaction; leaves prices alone when one starts on or after
  // that date (a quotation's, say) or the price in force there is the same. Returns whether it wrote one
  async recordOrderPrice(
    supplierItemId: string,
    at: { purchasingOrgId: string; siteId: string },
    order: OrderedPrice,
  ): Promise<boolean> {
    if (await this.repository.hasPriceOnOrAfter(supplierItemId, at, order.orderDate)) return false;
    const current = await this.repository.resolvePrice(supplierItemId, at, order.orderDate);
    if (current && SupplierItemPricesDomainService.isSamePrice(current, order)) return false;
    await this.applyPriceInsert(at, supplierItemId, {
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

  // Returns the paginated price timeline of a supplier item as a site reads it — the site in the table's context: its
  // override prices and the purchasing organization's it falls back to (of the named purchasing organization when one is
  // given); without one, every price RLS shows (a purchasing organization its own, a site its overrides and its
  // purchasing organizations')
  async findPricesForTable(
    supplierItemId: string,
    state: TableState,
    purchasingOrgId?: string,
  ): Promise<{ result: SupplierItemPriceDto[]; count: number }> {
    await this.requirePriceContext(supplierItemId);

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

    const { result, count } = await this.repository.findPricesForTable(supplierItemId, reading, {
      where,
      orderBy,
      limit,
      offset,
    });
    return { result: result.map((row) => SupplierItemPriceDto.from(row)), count };
  }

  // Returns the paginated prices of every supplier for an inventory item at one site: its overrides and the purchasing
  // organization's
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

  // Returns the price a site pays today for each supplier's item of an inventory item in one unit — the site's override
  // in force, else the purchasing organization's, the later start winning — keyed by supplier in one read; one with none
  // is left out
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

  // Resolves the price row a purchase order line defaults its scheme from: the site's override in force on the date,
  // else the purchasing organization's, or undefined when unpriced
  resolvePriceForOrderLine(
    supplierItemId: string,
    at: PriceAtSite,
    onDate: string,
  ): Promise<SupplierItemPrice | undefined> {
    return this.repository.resolvePrice(supplierItemId, at, onDate);
  }

  // A supplier item's price windows within a date range in one currency — the named purchasing organization's when given
  // — with the price in force, the one it replaced and the next scheduled; unpaged, for charts
  async findPriceHistory(
    supplierItemId: string,
    context: FilterCondition[],
    options: PriceHistoryOptions = {},
  ): Promise<SupplierItemPriceHistoryDto> {
    await this.requirePriceContext(supplierItemId);
    const currency = conditionValue(context, 'currency') ?? null;
    if (!currency) return { currency, timeline: null };
    const where = and(
      FilterProcessor.buildWhere(context, SupplierItemPricesDomainService.PRICE_HISTORY_FIELD_MAP),
      options.purchasingOrgId ? eq(supplierItemPrices.purchasingOrganizationId, options.purchasingOrgId) : undefined,
    );
    const windows = (await this.repository.findPriceHistory(supplierItemId, where)).map((row) =>
      PriceWindowDto.from(row),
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
          group.map((row) =>
            PriceWindowDto.from(row, SupplierItemPricesDomainService.perPrimary(row.unitPrice, factor)),
          ),
          today,
        ),
      );
    }
    return { currency, lines };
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

  // Whether a price in force wins over the one kept so far: the later start
  private static overrides(row: PriceInForceRow, kept: PriceInForceRow): boolean {
    return row.validFrom > kept.validFrom;
  }

  // The stratum a price row belongs to
  private static stratumOf(row: SupplierItemPrice): PriceStratum {
    return { purchasingOrgId: row.purchasingOrganizationId };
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
      supplierItemId,
      unitPrice: data.unitPrice,
      currencyCode: data.currencyCode,
      mrpId: data.mrpId,
      schemeBuyQty: data.schemeBuyQty,
      schemeFreeQty: data.schemeFreeQty,
      taxInclusive: data.taxInclusive,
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
    const date = new Date(`${isoDate}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() - 1);
    return date.toISOString().slice(0, 10);
  }

  // Today's date as an ISO calendar day (YYYY-MM-DD) for a new price's start
  private static today(): string {
    return new Date().toISOString().slice(0, 10);
  }
}
