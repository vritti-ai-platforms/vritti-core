import {
  InventoryItemSupplierDto,
  SupplierItemDto,
  SupplierItemTableRowDto,
} from '@domain/suppliers/dto/entity/supplier.dto';
import { Injectable } from '@nestjs/common';
import { conditionValue, type FieldMap, FilterOperators, FilterProcessor, isUuid } from '@vritti/api-sdk/conditions';
import { CursorCodec, type KeysetOrderBy, KeysetProcessor, type TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, desc, eq, gt, inArray, isNotNull, lt, not, or, sql } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import { formatISO, isMatch } from 'date-fns';
import {
  categories,
  inventoryItemSites,
  inventoryItemSourcingRules,
  inventoryItems,
  type NewSupplierItem,
  parties,
  type Supplier,
  type SupplierItem,
  siteRequiresSourcingRules,
  sourcingRuleInForce,
  supplierItems,
  supplierQuotationPostingChanges,
  suppliers,
  uom,
} from '@/db/schema';
import {
  ItemSourcingRuleTableRowDto,
  type SourcingRuleKind,
  SourcingRuleKindValues,
  SourcingRuleNeedValues,
  SourcingRuleValidityValues,
  SupplierSourcingRuleTableRowDto,
} from '../dto/entity/sourcing-rule.dto';
import { SourcingRulesAddPreviewDto } from '../dto/entity/sourcing-rules-add-preview.dto';
import {
  PurchasingDataSetHereValues,
  SupplierItemPurchasingDataRowDto,
} from '../dto/entity/supplier-item-purchasing-data-row.dto';
import type { AddSourcingRulesDto } from '../dto/request/add-sourcing-rules.dto';
import type { AddSupplierItemDto } from '../dto/request/add-supplier-item.dto';
import type { BulkSetSupplierItemDefaultLeadTimeDto } from '../dto/request/bulk-set-supplier-item-default-lead-time.dto';
import type { BulkSetSupplierItemMinOrderDto } from '../dto/request/bulk-set-supplier-item-min-order.dto';
import type { BulkSetSupplierItemPurchasingDataDto } from '../dto/request/bulk-set-supplier-item-purchasing-data.dto';
import type { DeleteSourcingRulesDto } from '../dto/request/delete-sourcing-rules.dto';
import type { DeleteSupplierItemPurchasingDataDto } from '../dto/request/delete-supplier-item-purchasing-data.dto';
import type { PurchasingDataTargetDto } from '../dto/request/purchasing-data-target.dto';

import type { SetSupplierItemPurchasingDataDto } from '../dto/request/set-supplier-item-purchasing-data.dto';
import type { UpdateSourcingRulesDto } from '../dto/request/update-sourcing-rules.dto';
import type { UpdateSupplierItemDto } from '../dto/request/update-supplier-item.dto';
import { type PreferredSourcingRow, SourcingRulesDomainRepository } from '../repositories/sourcing-rules.repository';
import {
  purchasingDataSetHere,
  SupplierItemsDomainRepository,
  type SupplierItemTerms,
} from '../repositories/supplier-items.repository';

// An item and unit a quotation prices for a supplier, before it is resolved to the supplier's item
export interface QuotedItem {
  supplierId: string;
  inventoryItemId: string;
  uomId: string;
  supplierItemCode: string | null;
  defaultLeadTimeDays?: number | null;
}

export type SupplierItemLine = { inventoryItemId: string; uomId?: string; onDate?: string | null };

export type AppliedQuotedItem = {
  supplierItemId: string;
  created: boolean;
  replacedCode: { previous: string | null; replacing: string } | null;
};

export const SourcingStatusValues = {
  HAS_SOURCING_RULE: 'HAS_SOURCING_RULE',
  BLOCKED: 'BLOCKED',
  NOT_LISTED: 'NOT_LISTED',
} as const;
export type SourcingStatus = (typeof SourcingStatusValues)[keyof typeof SourcingStatusValues];

@Injectable()
export class SupplierItemsDomainService {
  // Field map for the supplier-rooted "items linked to this supplier" view (joins inventory_items + uom)
  private static readonly FIELD_MAP: FieldMap = {
    inventoryItemName: { column: inventoryItems.name, type: 'string' },
    supplierItemCode: { column: supplierItems.supplierItemCode, type: 'string' },
    uomSymbol: { column: uom.symbol, type: 'string' },
  };

  // Field map for a supplier's items table: the item's own terms, plus the sites it is set up at
  private static readonly ITEM_FIELD_MAP: FieldMap = {
    ...SupplierItemsDomainService.FIELD_MAP,
    defaultLeadTimeDays: { column: supplierItems.defaultLeadTimeDays, type: 'number' },
    minOrderQuantity: { column: supplierItems.minOrderQuantity, type: 'number' },
    sites: {
      multiExpression: (values, operator) => {
        const atSites = sql`EXISTS (SELECT 1 FROM ${inventoryItemSourcingRules} WHERE ${inventoryItemSourcingRules.supplierId} = ${supplierItems.supplierId} AND ${inventoryItemSourcingRules.inventoryItemId} = ${supplierItems.inventoryItemId} AND ${inArray(inventoryItemSourcingRules.siteId, values)})`;
        return operator === FilterOperators.IS_NOT_ANY_OF ? sql`NOT ${atSites}` : atSites;
      },
      type: 'string',
    },
    isPreferred: {
      expression: (value, operator) => {
        const preferredSomewhere = sql`EXISTS (SELECT 1 FROM ${inventoryItemSourcingRules} WHERE ${inventoryItemSourcingRules.supplierId} = ${supplierItems.supplierId} AND ${inventoryItemSourcingRules.inventoryItemId} = ${supplierItems.inventoryItemId} AND ${inventoryItemSourcingRules.isPreferred})`;
        const wantPreferred = (String(value) === 'true') !== (operator === FilterOperators.NOT_EQUALS);
        return wantPreferred ? preferredSomewhere : sql`NOT ${preferredSomewhere}`;
      },
      type: 'boolean',
    },
  };

  // Field map for the inventory-item-rooted "suppliers carrying this item" view (joins suppliers + uom)
  private static readonly SUPPLIERS_FOR_ITEM_FIELD_MAP: FieldMap = {
    supplierName: { column: parties.displayName, type: 'string' },
    supplierCode: { column: suppliers.code, type: 'string' },
    supplierItemCode: { column: supplierItems.supplierItemCode, type: 'string' },
    uomSymbol: { column: uom.symbol, type: 'string' },
    minOrderQuantity: { column: supplierItems.minOrderQuantity, type: 'number' },
    isPreferred: { column: inventoryItemSourcingRules.isPreferred, type: 'boolean' },
  };

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly repository: SupplierItemsDomainRepository,
    private readonly sourcingRules: SourcingRulesDomainRepository,
  ) {}

  // Links an item to a supplier and sets it up at the given enrolled sites
  async addItem(
    supplierId: string,
    data: Omit<AddSupplierItemDto, 'supplierId'>,
    inventoryItemName: string,
  ): Promise<CreateResponseDto<SupplierItemDto>> {
    await this.requireSupplier(supplierId);

    const existing = await this.repository.findItemBySupplierInventoryItemAndUom(
      supplierId,
      data.inventoryItemId,
      data.uomId,
    );
    if (existing) {
      throw new BadRequestException({
        label: 'Duplicate Item',
        detail: 'This item with the selected UOM is already linked to this supplier.',
      });
    }
    await this.repository.assertMinOrderFitsUnit(data.uomId, data.minOrderQuantity);

    const uomSymbol = await this.repository.findUomSymbol(data.uomId);
    const created = await this.repository.createSupplierItem({
      supplierId,
      inventoryItemId: data.inventoryItemId,
      supplierItemCode: data.supplierItemCode,
      minOrderQuantity: data.minOrderQuantity,
      defaultLeadTimeDays: data.defaultLeadTimeDays,
      uomId: data.uomId,
    });
    return {
      success: true,
      message: `"${inventoryItemName}" (${uomSymbol}) added to supplier.`,
      data: SupplierItemDto.from({ ...created, siteCount: 0 }, inventoryItemName, uomSymbol),
    };
  }

  // Adds the item's sourcing rules at the site for the suppliers that have none there; a preferred rule takes over the
  // item's preferred rule at the site
  async createSourcingRules(dto: AddSourcingRulesDto, siteId: string): Promise<SuccessResponseDto> {
    SupplierItemsDomainService.assertValidity(dto.validFrom, dto.validTo);
    const flags = SupplierItemsDomainService.flagsOf(dto.rule);
    const supplierIds = _.uniq(dto.supplierIds);
    if (flags.isPreferred) SupplierItemsDomainService.assertOnePreferred(supplierIds.length, 'supplierIds');
    await this.requireSuppliersSellingItem(dto.inventoryItemId, supplierIds);
    const existing = await this.sourcingRules.findOfSuppliers(dto.inventoryItemId, siteId, supplierIds);
    const missing = _.difference(supplierIds, _.map(existing, 'supplierId'));

    await this.database.runInTransaction(async () => {
      if (flags.isPreferred && missing.length > 0)
        await this.sourcingRules.clearPreferred(dto.inventoryItemId, siteId, []);
      await this.sourcingRules.insertRules(
        missing.map((supplierId) => ({
          siteId,
          inventoryItemId: dto.inventoryItemId,
          supplierId,
          ...flags,
          validFrom: dto.validFrom ?? null,
          validTo: dto.validTo ?? null,
        })),
      );
    });
    const added = pluralize('sourcing rule', missing.length, true);
    return {
      success: true,
      message: existing.length ? `${added} added, ${existing.length} already set.` : `${added} added.`,
    };
  }

  async updateItem(
    supplierId: string,
    supplierItemId: string,
    data: Omit<UpdateSupplierItemDto, 'supplierId' | 'supplierItemId'>,
  ): Promise<SuccessResponseDto> {
    await this.requireSupplier(supplierId);
    const existing = await this.repository.findSupplierItemById(supplierItemId);
    if (!existing || existing.supplierId !== supplierId) {
      throw new NotFoundException('Supplier item not found.');
    }

    const update: Partial<NewSupplierItem> = {};
    if (data.supplierItemCode !== undefined) update.supplierItemCode = data.supplierItemCode ?? null;
    if (data.uomId !== undefined && data.uomId !== existing.uomId) {
      // Its prices are per this unit, so the unit is fixed once the item is priced
      if ((await this.repository.countPrices([supplierItemId])).prices > 0) {
        throw new BadRequestException({
          label: 'Item Is Priced',
          detail: `"${existing.inventoryItemName}" has prices per ${existing.uomSymbol}, so its unit cannot change. Add the item again in the other unit instead.`,
          errors: [{ field: 'uomId', message: `Priced per ${existing.uomSymbol}` }],
        });
      }
      update.uomId = data.uomId;
    }
    if (data.minOrderQuantity !== undefined) update.minOrderQuantity = data.minOrderQuantity;
    if (data.defaultLeadTimeDays !== undefined) update.defaultLeadTimeDays = data.defaultLeadTimeDays;
    if (update.uomId !== undefined || update.minOrderQuantity !== undefined) {
      await this.repository.assertMinOrderFitsUnit(
        update.uomId ?? existing.uomId,
        update.minOrderQuantity !== undefined ? update.minOrderQuantity : existing.minOrderQuantity,
      );
    }

    if (Object.keys(update).length === 0) {
      return { success: true, message: 'No changes to apply.' };
    }

    await this.repository.updateSupplierItem(supplierItemId, update);
    return { success: true, message: `"${existing.inventoryItemName}" (${existing.uomSymbol}) updated successfully.` };
  }

  // Changes the rule or validity of the item's sourcing rules at the site; preferring one takes over the item's
  // preferred rule there
  async updateSourcingRules(dto: UpdateSourcingRulesDto, siteId: string): Promise<SuccessResponseDto> {
    const rules = await this.requireRulesOfItem(dto.inventoryItemId, siteId, dto.ids);
    for (const rule of rules) {
      SupplierItemsDomainService.assertValidity(
        dto.validFrom !== undefined ? dto.validFrom : rule.validFrom,
        dto.validTo !== undefined ? dto.validTo : rule.validTo,
      );
    }
    const flags: Partial<ReturnType<typeof SupplierItemsDomainService.flagsOf>> = dto.rule
      ? SupplierItemsDomainService.flagsOf(dto.rule)
      : {};
    if (flags.isPreferred) SupplierItemsDomainService.assertOnePreferred(rules.length, 'ids');
    const ids = _.map(rules, 'id');
    await this.database.runInTransaction(async () => {
      if (flags.isPreferred) await this.sourcingRules.clearPreferred(dto.inventoryItemId, siteId, ids);
      await this.sourcingRules.updateRules(ids, { ...flags, validFrom: dto.validFrom, validTo: dto.validTo });
    });
    return { success: true, message: `${pluralize('sourcing rule', ids.length, true)} updated.` };
  }
  // Sets the supplier item's own lead time and minimum order in the request's purchasing org; null follows the
  // organization default
  async setPurchasingData(dto: SetSupplierItemPurchasingDataDto): Promise<SuccessResponseDto> {
    const item = await this.repository.findById(dto.supplierItemId);
    if (!item) throw new NotFoundException('Supplier item not found.');
    await this.repository.assertMinOrderFitsUnit(item.uomId, dto.minOrderQuantity);
    await this.repository.upsertPurchasingData({
      supplierItemId: dto.supplierItemId,
      siteId: dto.siteId ?? null,
      leadTimeDays: dto.leadTimeDays,
      minOrderQuantity: dto.minOrderQuantity,
    });
    return { success: true, message: 'Purchasing data saved.' };
  }

  // Sets the supplier's items' own lead time or minimum order, each at its level; an omitted field is left as it is
  async bulkSetPurchasingData(dto: BulkSetSupplierItemPurchasingDataDto): Promise<SuccessResponseDto> {
    if (dto.leadTimeDays === undefined && dto.minOrderQuantity === undefined) {
      throw new BadRequestException({ label: 'Nothing to Set', detail: 'Set a lead time or a minimum order.' });
    }
    const items = await this.requireSupplierItems(dto.supplierId, _.map(dto.targets, 'supplierItemId'));
    await this.repository.assertMinOrderFitsUnits(_.map(items, 'id'), dto.minOrderQuantity);
    const values = { leadTimeDays: dto.leadTimeDays, minOrderQuantity: dto.minOrderQuantity };

    await this.database.runInTransaction(async () => {
      for (const [siteId, ids] of SupplierItemsDomainService.itemIdsByLevel(dto.targets)) {
        const withOwn = await this.repository.findItemIdsWithPurchasingData(ids, siteId);
        await this.repository.updatePurchasingData(withOwn, siteId, values);
        await this.repository.insertPurchasingData(
          _.difference(ids, withOwn).map((supplierItemId) => ({ supplierItemId, siteId, ...values })),
        );
      }
    });
    return { success: true, message: `Purchasing data saved for ${pluralize('item', dto.targets.length, true)}.` };
  }

  // Puts back the code a quotation's posting replaced on a supplier item, unless it has changed again since
  restoreQuotedCode(supplierItemId: string, previousCode: string | null, replacingCode: string): Promise<boolean> {
    return this.repository.restoreCode(supplierItemId, previousCode, replacingCode);
  }

  // Sets the minimum order of the selected supplier items
  async bulkSetMinOrder(dto: BulkSetSupplierItemMinOrderDto): Promise<SuccessResponseDto> {
    await this.requireSupplier(dto.supplierId);
    await this.repository.assertMinOrderFitsUnits(dto.supplierItemIds, dto.minOrderQuantity);
    const updated = await this.repository.bulkUpdateSupplierItems(dto.supplierId, dto.supplierItemIds, {
      minOrderQuantity: dto.minOrderQuantity ?? null,
    });
    return {
      success: true,
      message: `Minimum order ${dto.minOrderQuantity == null ? 'cleared' : 'set'} on ${pluralize('item', updated.length, true)}.`,
    };
  }

  // Sets the default lead time of the selected supplier items; purchasing orgs without their own follow it
  async bulkSetDefaultLeadTime(dto: BulkSetSupplierItemDefaultLeadTimeDto): Promise<SuccessResponseDto> {
    await this.requireSupplier(dto.supplierId);
    const updated = await this.repository.bulkUpdateSupplierItems(dto.supplierId, dto.supplierItemIds, {
      defaultLeadTimeDays: dto.defaultLeadTimeDays,
    });
    const items = pluralize('item', updated.length, true);
    return {
      success: true,
      message:
        dto.defaultLeadTimeDays === null
          ? `Default lead time cleared on ${items}.`
          : `Default lead time set to ${pluralize('day', dto.defaultLeadTimeDays, true)} on ${items}.`,
    };
  }

  // Returns a supplier item by id, or undefined when it is out of reach
  findById(supplierItemId: string): Promise<SupplierItem | undefined> {
    return this.repository.findById(supplierItemId);
  }

  // Returns paginated supplier items for a supplier, each with whether its price history still lets it be deleted
  async findForTable(
    supplierId: string,
    state: TableState,
  ): Promise<{ result: SupplierItemTableRowDto[]; count: number }> {
    await this.requireSupplier(supplierId);
    const { result, count } = await this.repository.findItemsForTable(
      supplierId,
      SupplierItemsDomainService.tableOptions(state, SupplierItemsDomainService.ITEM_FIELD_MAP),
    );
    return { result: result.map((row) => SupplierItemTableRowDto.from(row)), count };
  }

  // Returns one page of a supplier's sourcing rules at the table's site, validity read on its as-of day; nothing until
  // the table names a site
  async findSourcingRulesForTable(
    supplierId: string,
    state: TableState,
  ): Promise<{ result: SupplierSourcingRuleTableRowDto[]; count: number }> {
    if (!state.filters.context.some((condition) => condition.field === 'site')) return { result: [], count: 0 };
    const day = SupplierItemsDomainService.asOfDay(state);
    const { result, count } = await this.sourcingRules.findForSupplierTable(
      supplierId,
      SupplierItemsDomainService.tableOptions(state, SupplierItemsDomainService.sourcingRulesFieldMap(day)),
    );
    return { result: result.map((row) => SupplierSourcingRuleTableRowDto.fromRow(row, day)), count };
  }

  // Returns one page of an item's sourcing rules at the site, each naming its supplier and the units it sells the item
  // in, validity read today
  async findItemSourcingRulesForTable(
    inventoryItemId: string,
    siteId: string,
    state: TableState,
  ): Promise<{ result: ItemSourcingRuleTableRowDto[]; count: number }> {
    const day = formatISO(new Date(), { representation: 'date' });
    const { result, count } = await this.sourcingRules.findForItemTable(
      inventoryItemId,
      siteId,
      SupplierItemsDomainService.tableOptions(state, SupplierItemsDomainService.itemSourcingRulesFieldMap(day)),
    );
    return { result: result.map((row) => ItemSourcingRuleTableRowDto.fromRow(row, day)), count };
  }
  // Returns one page of the supplier's items with the lead time and minimum order in force at the table's site and the
  // scope each comes from; nothing until the table names a site
  async findPurchasingDataForTable(
    supplierId: string,
    state: TableState,
  ): Promise<{ result: SupplierItemPurchasingDataRowDto[]; count: number }> {
    const siteId = SupplierItemsDomainService.purchasingDataSiteId(state);
    if (!siteId) return { result: [], count: 0 };
    const { result, count } = await this.repository.findPurchasingDataForTable(
      supplierId,
      siteId,
      SupplierItemsDomainService.tableOptions(state, SupplierItemsDomainService.purchasingDataFieldMap()),
    );
    return { result: result.map((row) => SupplierItemPurchasingDataRowDto.fromRow(row)), count };
  }

  // Returns what adding the item's sourcing rules at the site would do, without adding them: the rules it adds, the
  // preferred supplier it takes over from, and the allowed or preferred suppliers no purchasing org of the site can buy
  // from yet
  async findSourcingRulesAddPreview(dto: AddSourcingRulesDto, siteId: string): Promise<SourcingRulesAddPreviewDto> {
    const supplierIds = _.uniq(dto.supplierIds);
    const existing = await this.sourcingRules.findOfSuppliers(dto.inventoryItemId, siteId, supplierIds);
    const newCount = supplierIds.length - existing.length;
    const [[replaced], notOrderable] = await Promise.all([
      dto.rule === SourcingRuleKindValues.PREFERRED && newCount > 0
        ? this.sourcingRules.findPreferredOfOthers(dto.inventoryItemId, siteId, supplierIds)
        : [],
      dto.rule === SourcingRuleKindValues.BLOCKED ? [] : this.sourcingRules.findNotOrderableAtSite(supplierIds),
    ]);
    return SourcingRulesAddPreviewDto.from(
      newCount,
      existing.length,
      replaced?.supplierName ?? null,
      _.map(notOrderable, 'supplierName'),
    );
  }

  // Returns paginated supplier item options for select dropdowns and filters, each with the price in force
  findForSelect(
    query: SelectOptionsQueryDto,
    options?: {
      supplierId?: string;
      siteId?: string | null;
      purchaseOrderId?: string;
      excludeOnGoodsReceiptId?: string;
    },
  ): Promise<SelectQueryResult> {
    return this.repository.findForSelect(SupplierItemsDomainService.selectConfig(query), options);
  }

  // Returns paginated options of one supplier's items and units, with no price
  findForPlainSelect(query: SelectOptionsQueryDto, supplierId: string): Promise<SelectQueryResult> {
    return this.repository.findForPlainSelectOptions(SupplierItemsDomainService.selectConfig(query), supplierId);
  }

  // Returns paginated options of the quotation's supplier's items and units that the quotation can take another line for
  findForQuotationSelect(query: SelectOptionsQueryDto, quotationId: string): Promise<SelectQueryResult> {
    return this.repository.findForQuotationSelectOptions(SupplierItemsDomainService.selectConfig(query), quotationId);
  }

  // Returns paginated suppliers carrying an inventory item with a site's terms; no site leaves them empty
  // The legal entity's suppliers of the item; with a site in the table's context, only those supplying it to that site,
  // with their terms there
  findSuppliersForItemAtContextSite(
    inventoryItemId: string,
    state: TableState,
  ): Promise<{ result: InventoryItemSupplierDto[]; count: number }> {
    const contextSite = conditionValue(state.filters.context, 'site');
    const siteId = contextSite && isUuid(contextSite) ? contextSite : null;
    const context = state.filters.context.filter((condition) => condition.field !== 'site');
    return this.findSuppliersForItem(
      inventoryItemId,
      { ...state, filters: { ...state.filters, context } },
      { onlyAtSite: siteId !== null },
      siteId,
    );
  }

  async findSuppliersForItem(
    inventoryItemId: string,
    state: TableState,
    options: { onlyAtSite?: boolean } = {},
    siteId?: string | null,
  ): Promise<{ result: InventoryItemSupplierDto[]; count: number }> {
    const filterWhere = FilterProcessor.buildWhere(
      state.filters,
      SupplierItemsDomainService.SUPPLIERS_FOR_ITEM_FIELD_MAP,
    );
    const searchWhere = FilterProcessor.buildSearch(
      state.search,
      SupplierItemsDomainService.SUPPLIERS_FOR_ITEM_FIELD_MAP,
    );
    const where = and(
      filterWhere,
      searchWhere,
      options.onlyAtSite ? isNotNull(inventoryItemSourcingRules.id) : undefined,
    );
    const orderBy = FilterProcessor.buildOrderBy(state.sort, SupplierItemsDomainService.SUPPLIERS_FOR_ITEM_FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;

    const { result, count } = await this.repository.findSuppliersForItem(
      inventoryItemId,
      { where: where || undefined, orderBy, limit, offset },
      siteId,
    );

    return {
      result: result.map((row) =>
        InventoryItemSupplierDto.from(row, row.supplierName, row.supplierCode, row.uomSymbol),
      ),
      count,
    };
  }

  // Keyset feed of an item's supplier links, preferred at the site first
  async findSuppliersFeed(
    inventoryItemId: string,
    limit: number,
    cursor?: string,
    siteId?: string | null,
  ): Promise<{
    edges: { cursor: string; node: InventoryItemSupplierDto }[];
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
  }> {
    const orderByEntries: (KeysetOrderBy & { key: string })[] = [
      { column: inventoryItemSourcingRules.isPreferred, direction: 'desc', nulls: 'last', key: 'siteIsPreferred' },
      { column: supplierItems.createdAt, direction: 'desc', key: 'createdAt' },
      { column: supplierItems.id, direction: 'asc', key: 'id' },
    ];
    const orderBy = orderByEntries.map((e) => (e.direction === 'asc' ? asc(e.column) : desc(e.column)));
    const cursorWhere = cursor ? KeysetProcessor.buildAfter(orderByEntries, CursorCodec.decode(cursor)) : undefined;
    const where = and(eq(supplierItems.inventoryItemId, inventoryItemId), cursorWhere);

    const { rows, hasMore } = await this.repository.findSuppliersFeedKeyset({ where, orderBy, limit }, siteId);
    const edges = rows.map((row) => ({
      cursor: CursorCodec.encode(orderByEntries.map((e) => (row as Record<string, unknown>)[e.key])),
      node: InventoryItemSupplierDto.from(row, row.supplierName, row.supplierCode, row.uomSymbol),
    }));
    return {
      edges,
      pageInfo: { hasNextPage: hasMore, endCursor: edges.length > 0 ? edges[edges.length - 1].cursor : null },
    };
  }

  // Returns the inventory_item_id that owns a given supplier_items row, or null if not found.
  async findInventoryItemIdFor(supplierItemId: string): Promise<string | null> {
    const row = await this.repository.findSupplierItemById(supplierItemId);
    return row?.inventoryItemId ?? null;
  }

  // Finds the supplier's item for a quoted or ordered item and unit, creating it when the supplier does not have it yet;
  // returns the supplier item's id
  async findOrCreateItem(line: QuotedItem): Promise<string> {
    let item = await this.repository.findItemBySupplierInventoryItemAndUom(
      line.supplierId,
      line.inventoryItemId,
      line.uomId,
    );
    await this.requireSupplier(line.supplierId);
    if (!item) {
      item = await this.repository.createSupplierItem({
        supplierId: line.supplierId,
        inventoryItemId: line.inventoryItemId,
        supplierItemCode: line.supplierItemCode,
        uomId: line.uomId,
        defaultLeadTimeDays: line.defaultLeadTimeDays,
      });
    }
    return item.id;
  }

  // Resolves a quoted item to the supplier's item, creating it when missing and giving an existing one the quoted code; says
  // what it created or which code it replaced, so a quotation's posting can take it back
  async applyQuotedItem(line: QuotedItem): Promise<AppliedQuotedItem> {
    await this.requireSupplier(line.supplierId);
    const existing = await this.repository.findItemBySupplierInventoryItemAndUom(
      line.supplierId,
      line.inventoryItemId,
      line.uomId,
    );
    if (!existing) {
      const created = await this.repository.createSupplierItem({
        supplierId: line.supplierId,
        inventoryItemId: line.inventoryItemId,
        supplierItemCode: line.supplierItemCode,
        uomId: line.uomId,
      });
      return { supplierItemId: created.id, created: true, replacedCode: null };
    }
    if (line.supplierItemCode === null || line.supplierItemCode === existing.supplierItemCode) {
      return { supplierItemId: existing.id, created: false, replacedCode: null };
    }
    await this.repository.updateSupplierItem(existing.id, { supplierItemCode: line.supplierItemCode });
    return {
      supplierItemId: existing.id,
      created: false,
      replacedCode: { previous: existing.supplierItemCode, replacing: line.supplierItemCode },
    };
  }

  // Returns the supplier's item for an inventory item in a unit, or undefined when it has none
  findByItemAndUnit(supplierId: string, inventoryItemId: string, uomId: string): Promise<SupplierItem | undefined> {
    return this.repository.findItemBySupplierInventoryItemAndUom(supplierId, inventoryItemId, uomId);
  }

  // Returns the unit the supplier sells each item in at the site, keyed by inventory item
  async findSiteUnits(supplierId: string, siteId: string, inventoryItemIds: string[]): Promise<Map<string, string>> {
    if (inventoryItemIds.length === 0) return new Map();
    const rows = await this.repository.findSiteUnits(supplierId, siteId, [...new Set(inventoryItemIds)]);
    return new Map(rows.map((row) => [row.inventoryItemId, row.uomId]));
  }

  // The lead time and minimum order the supplier sells each item in each unit on at the site, in the purchasing org the
  // site buys it through, keyed by termsKey: the site's own, else the purchasing org's for every site, else the
  // organization default. Every calculation reads them here. An item the supplier does not sell is left out
  async findTermsAtSite(
    supplierId: string,
    siteId: string,
    items: { inventoryItemId: string; uomId: string }[],
  ): Promise<Map<string, SupplierItemTerms>> {
    if (items.length === 0) return new Map();
    const rows = await this.repository.findSiteTerms(supplierId, siteId, _.uniq(_.map(items, 'inventoryItemId')));
    const terms = new Map<string, SupplierItemTerms>();
    for (const item of items) {
      const ofItem = rows.filter((row) => row.inventoryItemId === item.inventoryItemId);
      const match = ofItem.find((row) => row.uomId === item.uomId) ?? ofItem[0];
      if (match) {
        terms.set(SupplierItemsDomainService.termsKey(item), {
          leadTimeDays: match.leadTimeDays,
          minOrderQuantity: match.minOrderQuantity,
        });
      }
    }
    return terms;
  }

  // Returns where each line stands in the site's sourcing rules for the supplier on the line's date and unit
  async findSourcing(supplierId: string, siteId: string, lines: SupplierItemLine[]): Promise<SourcingStatus[]> {
    if (lines.length === 0) return [];
    const today = formatISO(new Date(), { representation: 'date' });
    const entries = await this.sourcingRules.findForSourcing(
      supplierId,
      siteId,
      _.uniq(lines.map((line) => line.inventoryItemId)),
    );
    return lines.map((line) => {
      const day = line.onDate ?? today;
      const ofLine = entries.filter(
        (entry) => entry.inventoryItemId === line.inventoryItemId && SupplierItemsDomainService.inForceOn(entry, day),
      );
      if (ofLine.some((entry) => !entry.isBlocked)) return SourcingStatusValues.HAS_SOURCING_RULE;
      return ofLine.length > 0 ? SourcingStatusValues.BLOCKED : SourcingStatusValues.NOT_LISTED;
    });
  }

  // Returns the rule each item is preferred by at the site on its date, keyed by inventory item
  async findPreferredAtSite(
    siteId: string,
    items: { inventoryItemId: string; onDate?: string | null }[],
  ): Promise<Map<string, PreferredSourcingRow>> {
    if (items.length === 0) return new Map();
    const today = formatISO(new Date(), { representation: 'date' });
    const rules = await this.sourcingRules.findPreferredAtSite(
      siteId,
      _.uniq(items.map((item) => item.inventoryItemId)),
    );
    return new Map(
      items.flatMap((item) => {
        const day = item.onDate ?? today;
        const rule = rules.find(
          (candidate) =>
            candidate.inventoryItemId === item.inventoryItemId && SupplierItemsDomainService.inForceOn(candidate, day),
        );
        return rule ? [[item.inventoryItemId, rule] as const] : [];
      }),
    );
  }

  async unlinkItem(supplierId: string, supplierItemId: string): Promise<SuccessResponseDto> {
    await this.requireSupplier(supplierId);
    const existing = await this.repository.findSupplierItemById(supplierItemId);
    if (!existing || existing.supplierId !== supplierId) {
      throw new NotFoundException('Supplier item not found.');
    }

    await this.assertUnpriced([supplierItemId]);
    await this.repository.deleteSupplierItem(supplierItemId);
    return {
      success: true,
      message: `"${existing.inventoryItemName}" (${existing.uomSymbol}) deleted from the supplier.`,
    };
  }

  // Removes the item's sourcing rules at the site
  async deleteSourcingRules(dto: DeleteSourcingRulesDto, siteId: string): Promise<SuccessResponseDto> {
    const rules = await this.requireRulesOfItem(dto.inventoryItemId, siteId, dto.ids);
    await this.sourcingRules.deleteRules(_.map(rules, 'id'));
    return { success: true, message: `${pluralize('sourcing rule', rules.length, true)} removed.` };
  }
  // Removes the supplier's items' purchasing data records in the request's purchasing org, each at one site or every
  // site, so their values fall back to the scope below
  async deletePurchasingData(dto: DeleteSupplierItemPurchasingDataDto): Promise<SuccessResponseDto> {
    await this.requireSupplierItems(dto.supplierId, _.map(dto.targets, 'supplierItemId'));
    await this.database.runInTransaction(async () => {
      for (const [siteId, ids] of SupplierItemsDomainService.itemIdsByLevel(dto.targets)) {
        await this.repository.deletePurchasingData(ids, siteId);
      }
    });
    return { success: true, message: `Purchasing data removed for ${pluralize('item', dto.targets.length, true)}.` };
  }

  // Deletes a supplier item a quotation's posting created unless anything else points at it; whether it did
  deleteQuotedIfUnused(supplierItemId: string): Promise<boolean> {
    return this.repository.deleteUnreferenced(supplierItemId, [supplierQuotationPostingChanges]);
  }

  // Keys an item's terms by item and unit
  static termsKey(item: { inventoryItemId: string; uomId: string }): string {
    return `${item.inventoryItemId}:${item.uomId}`;
  }

  // The supplier's own items among the given ones, refusing any that is not
  private async requireSupplierItems(
    supplierId: string,
    ids: string[],
  ): Promise<{ id: string; inventoryItemId: string }[]> {
    const unique = _.uniq(ids);
    const items = await this.repository.findSupplierItemsOf(supplierId, unique);
    if (items.length !== unique.length) throw new NotFoundException('Supplier item not found.');
    return items;
  }

  // The item's sourcing rules at the site among the given ones, refusing any that is not
  private async requireRulesOfItem(inventoryItemId: string, siteId: string, ids: string[]) {
    const unique = _.uniq(ids);
    const rules = await this.sourcingRules.findOfItemAtSite(inventoryItemId, siteId, unique);
    if (rules.length !== unique.length) throw new NotFoundException('Sourcing rule not found.');
    return rules;
  }

  // Refuses a supplier that does not sell the item: a rule needs its supplier item for the unit, price and lead time an
  // order through it takes
  private async requireSuppliersSellingItem(inventoryItemId: string, supplierIds: string[]): Promise<void> {
    const selling = await this.sourcingRules.findSuppliersSellingItem(inventoryItemId, supplierIds);
    if (selling.length === supplierIds.length) return;
    throw new BadRequestException({
      label: "Supplier Doesn't Sell the Item",
      detail: 'Pick suppliers that have a supplier item for this item.',
      errors: [{ field: 'supplierIds', message: "Doesn't sell this item" }],
    });
  }
  // A supplier item with any price history cannot be deleted — the history is kept, so only an unpriced item goes
  private async assertUnpriced(supplierItemIds: string[]): Promise<void> {
    const { prices, purchasingOrgs } = await this.repository.countPrices(supplierItemIds);
    if (prices === 0) return;
    throw new ConflictException({
      label: 'Item Has Prices',
      detail: `${supplierItemIds.length === 1 ? 'This item has' : 'These items have'} ${pluralize('price', prices, true)} across ${pluralize('purchasing organization', purchasingOrgs, true)}. Price history is kept, so only an item that was never priced can be deleted.`,
    });
  }

  private async requireSupplier(supplierId: string): Promise<Supplier> {
    const supplier = await this.repository.findSupplierById(supplierId);
    if (!supplier) throw new NotFoundException('Supplier not found.');
    return supplier;
  }

  // Whether a sourcing rule is in force on a day: within its validity, either end open
  private static inForceOn(rule: { validFrom: string | null; validTo: string | null }, day: string): boolean {
    return (!rule.validFrom || rule.validFrom <= day) && (!rule.validTo || rule.validTo >= day);
  }

  // The flags a rule sets
  private static flagsOf(rule: SourcingRuleKind): { isPreferred: boolean; isBlocked: boolean } {
    return {
      isPreferred: rule === SourcingRuleKindValues.PREFERRED,
      isBlocked: rule === SourcingRuleKindValues.BLOCKED,
    };
  }

  // Rejects preferring more than one supplier, since a site prefers one supplier per item
  private static assertOnePreferred(count: number, field: string): void {
    if (count <= 1) return;
    throw new BadRequestException({
      label: 'One Preferred Supplier',
      detail: 'A site prefers one supplier for an item. Pick one to prefer.',
      errors: [{ field, message: 'More than one supplier' }],
    });
  }

  // Rejects a validity window that ends before it starts
  private static assertValidity(validFrom: string | null | undefined, validTo: string | null | undefined): void {
    if (!validFrom || !validTo || validTo >= validFrom) return;
    throw new BadRequestException({
      label: 'Invalid Validity',
      detail: 'The sourcing rule cannot end before it starts.',
      errors: [{ field: 'validTo', message: 'Before the start date' }],
    });
  }

  // Builds the field map of a supplier's sourcing rules table, whose validity is read on its as-of day
  private static sourcingRulesFieldMap(day: string): FieldMap {
    return {
      site: { column: inventoryItemSourcingRules.siteId, type: 'string' },
      inventoryItemName: { column: inventoryItems.name, type: 'string' },
      ...SupplierItemsDomainService.ruleFields(day),
      needsSourcingRule: {
        multiExpression: (values, operator) => {
          const needs = sql`(coalesce(${inventoryItemSites.sourcingRulesRequired}, false) or ${siteRequiresSourcingRules(inventoryItemSourcingRules.siteId)})`;
          const matches =
            or(
              values.includes(SourcingRuleNeedValues.REQUIRED) ? needs : undefined,
              values.includes(SourcingRuleNeedValues.NOT_REQUIRED) ? not(needs) : undefined,
            ) ?? sql`false`;
          return operator === FilterOperators.IS_NOT_ANY_OF ? not(matches) : matches;
        },
        type: 'string',
      },
    };
  }
  // Builds the field map of an item's sourcing rules table at the site, whose validity is read on the day
  private static itemSourcingRulesFieldMap(day: string): FieldMap {
    return {
      supplierName: { column: parties.displayName, type: 'string' },
      supplierCode: { column: suppliers.code, type: 'string' },
      ...SupplierItemsDomainService.ruleFields(day),
    };
  }

  // The fields every sourcing rules table filters and sorts by: its dates, its rule and its validity on the day
  private static ruleFields(day: string): FieldMap {
    return {
      validFrom: { column: inventoryItemSourcingRules.validFrom, type: 'string' },
      validTo: { column: inventoryItemSourcingRules.validTo, type: 'string' },
      rule: {
        multiExpression: (values, operator) => {
          const matches =
            or(
              values.includes(SourcingRuleKindValues.PREFERRED)
                ? eq(inventoryItemSourcingRules.isPreferred, true)
                : undefined,
              values.includes(SourcingRuleKindValues.ALLOWED)
                ? and(
                    eq(inventoryItemSourcingRules.isPreferred, false),
                    eq(inventoryItemSourcingRules.isBlocked, false),
                  )
                : undefined,
              values.includes(SourcingRuleKindValues.BLOCKED)
                ? eq(inventoryItemSourcingRules.isBlocked, true)
                : undefined,
            ) ?? sql`false`;
          return operator === FilterOperators.IS_NOT_ANY_OF ? not(matches) : matches;
        },
        type: 'string',
      },
      validity: {
        multiExpression: (values, operator) => {
          const matches =
            or(
              values.includes(SourcingRuleValidityValues.IN_FORCE)
                ? sourcingRuleInForce(inventoryItemSourcingRules, day)
                : undefined,
              values.includes(SourcingRuleValidityValues.SCHEDULED)
                ? gt(inventoryItemSourcingRules.validFrom, day)
                : undefined,
              values.includes(SourcingRuleValidityValues.ENDED)
                ? lt(inventoryItemSourcingRules.validTo, day)
                : undefined,
            ) ?? sql`false`;
          return operator === FilterOperators.IS_NOT_ANY_OF ? not(matches) : matches;
        },
        type: 'string',
      },
    };
  }

  // The day a sourcing rules table reads validity on: its as-of context, else today
  private static asOfDay(state: TableState): string {
    const asOf = conditionValue(state.filters.context, 'asOf');
    return typeof asOf === 'string' && isMatch(asOf, 'yyyy-MM-dd')
      ? asOf
      : formatISO(new Date(), { representation: 'date' });
  }

  // Builds the field map of a supplier's purchasing data table at a level: one site, or every site
  private static purchasingDataFieldMap(): FieldMap {
    return {
      inventoryItemName: { column: inventoryItems.name, type: 'string' },
      setHere: {
        multiExpression: (values, operator) => {
          const own = purchasingDataSetHere();
          const matches =
            or(
              values.includes(PurchasingDataSetHereValues.YES) ? own : undefined,
              values.includes(PurchasingDataSetHereValues.NO) ? not(own) : undefined,
            ) ?? sql`false`;
          return operator === FilterOperators.IS_NOT_ANY_OF ? not(matches) : matches;
        },
        type: 'string',
      },
    };
  }

  // The site the purchasing data table's site context names, if any
  static purchasingDataSiteId(state: TableState): string | undefined {
    const site = conditionValue(state.filters.context, 'site');
    return site && isUuid(site) ? site : undefined;
  }

  // The supplier item ids of the targets per level, a site or null for every site
  private static itemIdsByLevel(targets: PurchasingDataTargetDto[]): Map<string | null, string[]> {
    const byLevel = new Map<string | null, string[]>();
    for (const target of targets) {
      const ids = byLevel.get(target.siteId) ?? [];
      if (!ids.includes(target.supplierItemId)) ids.push(target.supplierItemId);
      byLevel.set(target.siteId, ids);
    }
    return byLevel;
  }

  private static tableOptions(state: TableState, fieldMap: FieldMap) {
    const { limit = 20, offset = 0 } = state.pagination;
    return {
      where: and(
        FilterProcessor.buildWhere(state.filters, fieldMap),
        FilterProcessor.buildSearch(state.search, fieldMap),
      ),
      orderBy: FilterProcessor.buildOrderBy(state.sort, fieldMap),
      limit,
      offset,
    };
  }

  // What every supplier item picker lists by: the item's name, tracking and category, and its unit
  private static selectConfig(query: SelectOptionsQueryDto) {
    return {
      ...selectPageOptions(query),
      value: { default: 'id', allowed: { id: supplierItems.id } },
      label: { default: 'name', allowed: { name: inventoryItems.name } },
      description: { default: null, allowed: { tracking: inventoryItems.tracking } },
      groupId: {
        default: 'categoryId',
        allowed: {
          categoryId: {
            value: inventoryItems.categoryId,
            groups: { table: categories, id: categories.id, label: categories.name },
          },
        },
      },
      additionals: {
        allowed: {
          inventoryItemId: supplierItems.inventoryItemId,
          uomId: supplierItems.uomId,
          symbol: uom.symbol,
          allowDecimal: uom.allowDecimal,
          minOrderQuantity: supplierItems.minOrderQuantity,
        },
      },
      orderBy: { default: 'name', allowed: { name: inventoryItems.name, sku: inventoryItems.sku } },
    };
  }
}
