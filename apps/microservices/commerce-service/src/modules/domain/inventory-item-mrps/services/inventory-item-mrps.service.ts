import { Injectable } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import { and, asc } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { CurrencyAmountDto, majorToMinor } from '@vritti/api-sdk/money';
import {
  requestsAdditional,
  type SelectModeQueryOf,
  type SelectQueryResult,
  selectPageOptions,
} from '@vritti/api-sdk/select';
import { type InventoryItemMrp, inventoryItemMrps, supplierQuotationPostingChanges, uom } from '@/db/schema';
import { InventoryItemMrpDto } from '../dto/entity/inventory-item-mrp.dto';
import type { AddInventoryItemMrpDto } from '../dto/request/add-inventory-item-mrp.dto';
import {
  INVENTORY_ITEM_MRP_SELECT_MODES,
  InventoryItemMrpSelectModeValues,
} from '../dto/request/inventory-item-mrps-select-query.dto';
import type { UpdateInventoryItemMrpDto } from '../dto/request/update-inventory-item-mrp.dto';
import {
  InventoryItemMrpsDomainRepository,
  type InventoryItemMrpWithUom,
} from '../repositories/inventory-item-mrps.repository';

export type MrpLine = { inventoryItemId: string; uomId: string };

type InventoryItemMrpSelectResult = Awaited<ReturnType<InventoryItemMrpsDomainRepository['findForItemSelectOptions']>>;

@Injectable()
export class InventoryItemMrpsDomainService {
  private static readonly FIELD_MAP: FieldMap = {
    uomSymbol: { column: uom.symbol, type: 'string' },
    currencyCode: { column: inventoryItemMrps.currencyCode, type: 'string' },
    amount: { column: inventoryItemMrps.amount, type: 'number' },
    isCurrent: { column: inventoryItemMrps.isCurrent, type: 'boolean' },
    sourcedAt: { column: inventoryItemMrps.sourcedAt, type: 'string' },
  };

  // Search runs ILIKE, which numbers and timestamps don't support — so it only covers the text columns
  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    uomSymbol: InventoryItemMrpsDomainService.FIELD_MAP.uomSymbol,
    currencyCode: InventoryItemMrpsDomainService.FIELD_MAP.currencyCode,
  };

  constructor(private readonly repository: InventoryItemMrpsDomainRepository) {}

  // Inserts a new suggested MRP for an (item, uom, currency); refuses an amount already recorded for it
  async create(dto: AddInventoryItemMrpDto): Promise<InventoryItemMrp> {
    const currencyCode = dto.amount.currency;
    const amount = majorToMinor(dto.amount.value, currencyCode, 'amount');
    await this.repository.assertAmountFree(dto.inventoryItemId, dto.uomId, currencyCode, amount);
    const row = await this.repository.createMrp(dto.inventoryItemId, dto.uomId, currencyCode, amount);
    const total = await this.repository.countForTriple(dto.inventoryItemId, dto.uomId, currencyCode);
    if (total === 1) return (await this.repository.setCurrent(row.id)) ?? row;
    return row;
  }

  // Records the latest suggested MRP for an (item, uom, currency); called when a goods receipt is posted.
  upsert(
    inventoryItemId: string,
    uomId: string,
    currencyCode: string,
    amount: bigint,
    sourceLotId: string | null,
  ): Promise<InventoryItemMrp> {
    return this.repository.upsert(inventoryItemId, uomId, currencyCode, amount, sourceLotId);
  }

  // Updates an existing MRP row's amount by id; resolves undefined when no row matched
  updateAmount(dto: UpdateInventoryItemMrpDto): Promise<InventoryItemMrp | undefined> {
    const amount = majorToMinor(dto.amount.value, dto.amount.currency, 'amount');
    return this.repository.updateAmount(dto.id, amount);
  }

  // Promotes one recorded MRP to the current one for its triple; resolves undefined when none matched
  setCurrent(id: string): Promise<InventoryItemMrp | undefined> {
    return this.repository.setCurrent(id);
  }

  // Returns one MRP with its unit's symbol, read back after it is written
  findByIdWithUom(id: string): Promise<InventoryItemMrpWithUom> {
    return this.repository.findByIdWithUom(id);
  }

  // Returns one item's MRPs for the data table, by unit and currency unless the table sorts them
  async findForTable(
    inventoryItemId: string,
    state: TableState,
  ): Promise<{ result: InventoryItemMrpDto[]; count: number }> {
    const fieldMap = InventoryItemMrpsDomainService.FIELD_MAP;
    const { limit = 20, offset = 0 } = state.pagination;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, fieldMap);
    const { result, count } = await this.repository.findForTable(inventoryItemId, {
      where: and(
        FilterProcessor.buildWhere(state.filters, fieldMap),
        FilterProcessor.buildSearch(state.search, InventoryItemMrpsDomainService.SEARCH_FIELD_MAP),
      ),
      orderBy: orderBy.length > 0 ? orderBy : [asc(uom.symbol), asc(inventoryItemMrps.currencyCode)],
      limit,
      offset,
    });
    return { result: result.map((row) => InventoryItemMrpDto.from(row)), count };
  }

  // Returns MRP options in the request's mode: item lists an inventory item's printed MRPs, variant the ones a variant
  // could be listed at through its bill of materials; each reads as its amount per its pack unit when amountLabel is
  // asked for
  async findForSelect(query: SelectModeQueryOf<typeof INVENTORY_ITEM_MRP_SELECT_MODES>): Promise<SelectQueryResult> {
    switch (query.mode) {
      case InventoryItemMrpSelectModeValues.VARIANT:
        return this.withAmountLabel(
          query,
          await this.repository.findForVariantSelectOptions(selectPageOptions(query), {
            variantId: query.variantId,
            currencyCode: query.currencyCode,
            catalogId: query.catalogId,
          }),
        );
      case InventoryItemMrpSelectModeValues.QUOTATION:
        return this.withAmountLabel(
          query,
          await this.repository.findForQuotationSelectOptions(selectPageOptions(query), {
            quotationId: query.quotationId,
            inventoryItemId: query.inventoryItemId,
            uomId: query.uomId,
          }),
        );
      default:
        return this.withAmountLabel(
          query,
          await this.repository.findForItemSelectOptions(selectPageOptions(query), {
            inventoryItemId: query.inventoryItemId,
            uomId: query.uomId,
            currencyCode: query.currencyCode,
          }),
        );
    }
  }

  // Returns the MRP a supplier quoted for an (item, uom, currency) — reusing an equal amount, recording a new one —
  // without changing which MRP is current
  findOrRecord(
    inventoryItemId: string,
    uomId: string,
    currencyCode: string,
    amount: bigint,
  ): Promise<InventoryItemMrp> {
    return this.repository.findOrInsert(inventoryItemId, uomId, currencyCode, amount);
  }

  // Returns the MRP a quotation's posting quotes for an (item, uom, currency), recording it when new, and whether it did,
  // so the posting can take it back
  async findOrRecordQuoted(
    line: MrpLine,
    currencyCode: string,
    amount: bigint,
  ): Promise<{ mrpId: string; recorded: boolean }> {
    const { mrp, inserted } = await this.repository.findOrInsertNoting(
      line.inventoryItemId,
      line.uomId,
      currencyCode,
      amount,
    );
    return { mrpId: mrp.id, recorded: inserted };
  }

  // Whether the item has an MRP of this amount in the unit and currency
  async hasAmount(line: MrpLine, currencyCode: string, amount: bigint): Promise<boolean> {
    return !!(await this.repository.findByAmount(line.inventoryItemId, line.uomId, currencyCode, amount));
  }

  // Returns the current MRP id of each item in its unit in the currency, keyed by mrpLineKey; lines without one are absent
  async findCurrentIds(lines: MrpLine[], currencyCode: string): Promise<Map<string, string>> {
    const rows = await this.repository.findCurrentOfItems(
      _.uniq(lines.map((line) => line.inventoryItemId)),
      currencyCode,
    );
    return new Map(rows.map((row) => [InventoryItemMrpsDomainService.mrpLineKey(row), row.id]));
  }

  // Rejects an MRP that is not one of the item's in the unit and currency
  async assertOfItem(mrpId: string, line: MrpLine, currencyCode: string): Promise<void> {
    const mrp = await this.repository.findById(mrpId);
    if (
      mrp &&
      mrp.inventoryItemId === line.inventoryItemId &&
      mrp.uomId === line.uomId &&
      mrp.currencyCode === currencyCode
    ) {
      return;
    }
    throw new BadRequestException({
      label: 'Invalid MRP',
      detail: `Pick one of the item's MRPs for this unit in ${currencyCode}.`,
      errors: [{ field: 'mrpId', message: "Not one of this item's MRPs for the unit" }],
    });
  }

  // Keys a line by its item and unit
  static mrpLineKey(line: MrpLine): string {
    return `${line.inventoryItemId}|${line.uomId}`;
  }

  // Returns one MRP, or undefined when it is out of reach
  findById(id: string): Promise<InventoryItemMrp | undefined> {
    return this.repository.findById(id);
  }

  // Returns whether the unit is one the item can use, its own conversions included
  isItemUnit(inventoryItemId: string, uomId: string): Promise<boolean> {
    return this.repository.isItemUnit(inventoryItemId, uomId);
  }

  // Deletes an MRP row by id; resolves the deleted row or undefined when none matched
  delete(id: string): Promise<InventoryItemMrp | undefined> {
    return this.repository.deleteOne(id);
  }
  // Deletes an MRP a quotation's posting recorded, unless it has become the item's current one or anything but those
  // postings' records points at it — a price, an order line, a lot or a listing in any workspace; whether it did
  deleteQuotedIfUnused(mrpId: string): Promise<boolean> {
    return this.repository.deleteUnreferenced(mrpId, [supplierQuotationPostingChanges]);
  }

  // Adds amountLabel when asked for: the amount in major units of its currency — which decides how many decimals it has,
  // so it is read here and nowhere else — per its unit, the currency left out when the picker names it or quotes in one
  private withAmountLabel(
    query: SelectModeQueryOf<typeof INVENTORY_ITEM_MRP_SELECT_MODES>,
    result: InventoryItemMrpSelectResult,
  ): SelectQueryResult {
    if (!requestsAdditional(query, 'amountLabel')) return result;
    const oneCurrency = query.mode === InventoryItemMrpSelectModeValues.QUOTATION || query.currencyCode !== undefined;
    return {
      ...result,
      options: result.options.map((option) => {
        const { amount = '0', currencyCode = '', uomSymbol = '' } = option.additionals ?? {};
        const price = CurrencyAmountDto.from(BigInt(amount), currencyCode);
        const shown = oneCurrency ? price.value : `${price.currency} ${price.value}`;
        return { ...option, additionals: { ...option.additionals, amountLabel: `${shown} / ${uomSymbol}` } };
      }),
    };
  }
}
