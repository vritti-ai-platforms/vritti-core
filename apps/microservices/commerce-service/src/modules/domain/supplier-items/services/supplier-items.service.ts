import {
  InventoryItemSupplierDto,
  SupplierItemDetailDto,
  SupplierItemDto,
} from '@domain/suppliers/dto/entity/supplier.dto';
import { Injectable } from '@nestjs/common';
import { conditionValue, type FieldMap, FilterOperators, FilterProcessor, isUuid } from '@vritti/api-sdk/conditions';
import { CursorCodec, type KeysetOrderBy, KeysetProcessor, type TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, desc, eq, inArray, isNotNull, sql } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import {
  categories,
  inventoryItems,
  type NewSupplierItem,
  type NewSupplierSourceListEntry,
  parties,
  type Supplier,
  type SupplierItem,
  type SupplierSourceListEntry,
  supplierItems,
  supplierQuotationPostingChanges,
  supplierSourceList,
  suppliers,
  uom,
} from '@/db/schema';
import { SupplierItemCountsDto } from '../dto/entity/supplier-item-counts.dto';
import { SupplierItemPurchasingOrgDto } from '../dto/entity/supplier-item-purchasing-org.dto';
import { SupplierSiteItemDto, SupplierSourceListRowDto } from '../dto/entity/supplier-site-item.dto';
import type { AddSupplierItemDto } from '../dto/request/add-supplier-item.dto';
import type { AddSupplierSiteItemDto } from '../dto/request/add-supplier-site-item.dto';
import type { BulkSetSupplierItemDefaultLeadTimeDto } from '../dto/request/bulk-set-supplier-item-default-lead-time.dto';
import type { BulkSetSupplierItemMinOrderDto } from '../dto/request/bulk-set-supplier-item-min-order.dto';
import type { BulkSetSupplierSiteItemPreferredDto } from '../dto/request/bulk-set-supplier-site-item-preferred.dto';
import type { SetSupplierItemPurchasingOrgDto } from '../dto/request/set-supplier-item-purchasing-org.dto';
import type { UpdateSupplierItemDto } from '../dto/request/update-supplier-item.dto';
import type { UpdateSupplierSiteItemDto } from '../dto/request/update-supplier-site-item.dto';
import { SupplierItemsDomainRepository } from '../repositories/supplier-items.repository';

// An item and unit a quotation prices for a supplier, before it is resolved to the supplier's item
export interface QuotedItem {
  supplierId: string;
  inventoryItemId: string;
  uomId: string;
  supplierItemCode: string | null;
  defaultLeadTimeDays?: number;
}

export type SupplierItemLine = { inventoryItemId: string; uomId?: string };

export type AppliedQuotedItem = {
  supplierItemId: string;
  created: boolean;
  replacedCode: { previous: string | null; replacing: string } | null;
};

export const SourcingStatusValues = {
  ON_SOURCE_LIST: 'ON_SOURCE_LIST',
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
        const atSites = sql`EXISTS (SELECT 1 FROM ${supplierSourceList} WHERE ${supplierSourceList.supplierItemId} = ${supplierItems.id} AND ${inArray(supplierSourceList.siteId, values)})`;
        return operator === FilterOperators.IS_NOT_ANY_OF ? sql`NOT ${atSites}` : atSites;
      },
      type: 'string',
    },
    isPreferred: {
      expression: (value, operator) => {
        const preferredSomewhere = sql`EXISTS (SELECT 1 FROM ${supplierSourceList} WHERE ${supplierSourceList.supplierItemId} = ${supplierItems.id} AND ${supplierSourceList.isPreferred})`;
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
    isPreferred: { column: supplierSourceList.isPreferred, type: 'boolean' },
  };

  // Field map for a supplier's source list table, which its supplierItemId context filter narrows to one item
  private static readonly SOURCE_LIST_FIELD_MAP: FieldMap = {
    supplierItemId: { column: supplierSourceList.supplierItemId, type: 'string' },
    siteId: { column: supplierSourceList.siteId, type: 'string' },
    inventoryItemName: { column: inventoryItems.name, type: 'string' },
    isPreferred: { column: supplierSourceList.isPreferred, type: 'boolean' },
    isBlocked: { column: supplierSourceList.isBlocked, type: 'boolean' },
    validFrom: { column: supplierSourceList.validFrom, type: 'string' },
    validTo: { column: supplierSourceList.validTo, type: 'string' },
  };

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly repository: SupplierItemsDomainRepository,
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

  // Adds a supplier item to a site's source list in the request's purchasing org
  async createSiteItem(dto: AddSupplierSiteItemDto): Promise<CreateResponseDto<SupplierSiteItemDto>> {
    const item = await this.repository.findById(dto.supplierItemId);
    if (!item) throw new NotFoundException('Supplier item not found.');
    await this.requireSupplier(item.supplierId);
    await this.assertEnrolled(item.supplierId);
    SupplierItemsDomainService.assertValidity(dto.validFrom, dto.validTo);
    if (await this.repository.findSiteItem(dto.supplierItemId, dto.siteId)) {
      throw new BadRequestException({
        label: 'Already At Site',
        detail: 'This item is already set up at the selected site.',
        errors: [{ field: 'siteId', message: 'Already set up at this site' }],
      });
    }

    const supplierSiteItem = await this.database.runInTransaction(async () => {
      const [created] = await this.repository.insertSiteItems([
        {
          siteId: dto.siteId,
          supplierItemId: dto.supplierItemId,
          inventoryItemId: item.inventoryItemId,
          isBlocked: dto.isBlocked ?? false,
          validFrom: dto.validFrom ?? null,
          validTo: dto.validTo ?? null,
        },
      ]);
      return dto.isPreferred ? this.applySiteItemSettings(created, { isPreferred: true }) : created;
    });
    return {
      success: true,
      message: "Item added to the site's source list.",
      data: SupplierSiteItemDto.from(supplierSiteItem),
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

  // Updates a site's source list entry; an omitted field is left as it is
  async updateSiteItem(dto: UpdateSupplierSiteItemDto): Promise<SuccessResponseDto> {
    const existing = await this.repository.findSiteItemById(dto.id);
    if (!existing) throw new NotFoundException('Source list entry not found.');
    SupplierItemsDomainService.assertValidity(
      dto.validFrom !== undefined ? dto.validFrom : existing.validFrom,
      dto.validTo !== undefined ? dto.validTo : existing.validTo,
    );
    await this.database.runInTransaction(() =>
      this.applySiteItemSettings(existing, {
        isPreferred: dto.isPreferred,
        isBlocked: dto.isBlocked,
        validFrom: dto.validFrom,
        validTo: dto.validTo,
      }),
    );
    return { success: true, message: 'Source list entry updated successfully.' };
  }

  // Sets the supplier item's own lead time and minimum order in the request's purchasing org; null follows the
  // organization default
  async setPurchasingOrgData(dto: SetSupplierItemPurchasingOrgDto): Promise<SuccessResponseDto> {
    const item = await this.repository.findById(dto.supplierItemId);
    if (!item) throw new NotFoundException('Supplier item not found.');
    await this.repository.assertMinOrderFitsUnit(item.uomId, dto.minOrderQuantity);
    await this.repository.upsertPurchasingOrgData({
      supplierItemId: dto.supplierItemId,
      siteId: dto.siteId ?? null,
      leadTimeDays: dto.leadTimeDays,
      minOrderQuantity: dto.minOrderQuantity,
    });
    return { success: true, message: 'Purchasing data saved.' };
  }

  // Marks the selected supplier items preferred (or not) at the selected sites; items not set up at a site are skipped
  // Puts back the code a quotation's posting replaced on a supplier item, unless it has changed again since
  restoreQuotedCode(supplierItemId: string, previousCode: string | null, replacingCode: string): Promise<boolean> {
    return this.repository.restoreCode(supplierItemId, previousCode, replacingCode);
  }

  async bulkSetSiteItemsPreferred(dto: BulkSetSupplierSiteItemPreferredDto): Promise<SuccessResponseDto> {
    await this.requireSupplier(dto.supplierId);
    const siteItems = await this.repository.findSiteItemsFor(dto.supplierItemIds, [...new Set(dto.siteIds)]);
    await this.database.runInTransaction(async () => {
      for (const supplierSiteItem of siteItems) {
        await this.applySiteItemSettings(supplierSiteItem, { isPreferred: dto.isPreferred });
      }
    });
    return {
      success: true,
      message: `${pluralize('site item', siteItems.length, true)} marked ${dto.isPreferred ? 'preferred' : 'not preferred'}.`,
    };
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
    return {
      success: true,
      message: `Default lead time set to ${pluralize('day', dto.defaultLeadTimeDays, true)} on ${pluralize('item', updated.length, true)}.`,
    };
  }

  // Returns a supplier item by id, or undefined when it is out of reach
  findById(supplierItemId: string): Promise<SupplierItem | undefined> {
    return this.repository.findById(supplierItemId);
  }

  // Returns paginated supplier items for a supplier
  async findForTable(supplierId: string, state: TableState): Promise<{ result: SupplierItemDto[]; count: number }> {
    await this.requireSupplier(supplierId);
    const { result, count } = await this.repository.findItemsForTable(
      supplierId,
      SupplierItemsDomainService.tableOptions(state, SupplierItemsDomainService.ITEM_FIELD_MAP),
    );
    return { result: result.map((row) => SupplierItemDto.from(row, row.inventoryItemName, row.uomSymbol)), count };
  }

  // Returns one page of a supplier's source list across its items, narrowed to one item by the table's context
  async findSourceListForTable(
    supplierId: string,
    state: TableState,
  ): Promise<{ result: SupplierSourceListRowDto[]; count: number }> {
    const { result, count } = await this.repository.findSourceListForTable(
      supplierId,
      SupplierItemsDomainService.tableOptions(state, SupplierItemsDomainService.SOURCE_LIST_FIELD_MAP),
    );
    return { result: result.map(SupplierSourceListRowDto.fromRow), count };
  }

  // Counts a supplier item's sites and prices as far as the request reads them, one per tab of its detail page
  async findCounts(supplierItemId: string): Promise<SupplierItemCountsDto> {
    return SupplierItemCountsDto.from(await this.repository.findCountsOrThrow(supplierItemId));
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
    const where = and(filterWhere, searchWhere, options.onlyAtSite ? isNotNull(supplierSourceList.id) : undefined);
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
      { column: supplierSourceList.isPreferred, direction: 'desc', nulls: 'last', key: 'siteIsPreferred' },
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

  // Returns a supplier item's setup at a site, or undefined when it is not set up there
  findSiteItem(supplierItemId: string, siteId: string): Promise<SupplierSourceListEntry | undefined> {
    return this.repository.findSiteItem(supplierItemId, siteId);
  }

  // Returns the inventory_item_id that owns a given supplier_items row, or null if not found.
  async findInventoryItemIdFor(supplierItemId: string): Promise<string | null> {
    const row = await this.repository.findSupplierItemById(supplierItemId);
    return row?.inventoryItemId ?? null;
  }

  // Returns a supplier item with display joins and supplier code
  async findItemDetail(supplierItemId: string): Promise<SupplierItemDetailDto> {
    const row = await this.repository.findItemDetailById(supplierItemId);
    if (!row) throw new NotFoundException('Supplier item not found.');
    return SupplierItemDetailDto.fromDetail(row, row.inventoryItemName, row.uomSymbol);
  }

  // Returns the supplier item's own lead time and minimum order in the request's purchasing org beside the organization
  // defaults
  async findPurchasingOrgData(supplierItemId: string, siteId: string | null): Promise<SupplierItemPurchasingOrgDto> {
    const item = await this.repository.findById(supplierItemId);
    if (!item) throw new NotFoundException('Supplier item not found.');
    const [own, everySite] = await Promise.all([
      this.repository.findPurchasingOrgData(supplierItemId, siteId),
      siteId ? this.repository.findPurchasingOrgData(supplierItemId, null) : undefined,
    ]);
    return SupplierItemPurchasingOrgDto.from(item, siteId, own, everySite);
  }

  // Finds the supplier's item for a quoted item and unit — creating it when the supplier does not have it yet — and sets
  // it up at the site when the site does not carry it (with no site, for the whole legal entity, it sets up nowhere);
  // returns the supplier item's id
  async findOrCreateItemAtSite(line: QuotedItem, siteId: string | null): Promise<string> {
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
    if (siteId && !(await this.repository.findSiteItem(item.id, siteId))) {
      await this.repository.insertSiteItems([
        { siteId, supplierItemId: item.id, inventoryItemId: item.inventoryItemId },
      ]);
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

  // Returns the unit the supplier sells each item in at the site — its site item's, else its supplier item's — keyed by
  // inventory item; items the supplier has no item for are left out
  async findSiteUnits(supplierId: string, siteId: string, inventoryItemIds: string[]): Promise<Map<string, string>> {
    if (inventoryItemIds.length === 0) return new Map();
    const rows = await this.repository.findSiteUnits(supplierId, siteId, [...new Set(inventoryItemIds)]);
    return new Map(rows.map((row) => [row.inventoryItemId, row.uomId]));
  }

  // Returns the supplier's lead time at the site for each item in its unit, keyed by item and unit — in force in the
  // purchasing org the site buys it through; items the supplier has no item for are left out
  async findSiteLeadTimes(
    supplierId: string,
    siteId: string,
    items: { inventoryItemId: string; uomId: string }[],
  ): Promise<Map<string, number>> {
    if (items.length === 0) return new Map();
    const rows = await this.repository.findSiteLeadTimes(supplierId, siteId, [
      ...new Set(items.map((item) => item.inventoryItemId)),
    ]);
    const leadTimes = new Map<string, number>();
    for (const item of items) {
      const ofItem = rows.filter((row) => row.inventoryItemId === item.inventoryItemId);
      const match = ofItem.find((row) => row.uomId === item.uomId) ?? ofItem[0];
      if (match) leadTimes.set(SupplierItemsDomainService.leadTimeKey(item), match.leadTimeDays);
    }
    return leadTimes;
  }

  // Where each line stands on the site's source list for the supplier, in the line's unit when it has one: on it when an
  // entry in force is not blocked, blocked when every entry in force is, else not listed
  async findSourcing(supplierId: string, siteId: string, lines: SupplierItemLine[]): Promise<SourcingStatus[]> {
    if (lines.length === 0) return [];
    const entries = await this.repository.findSourceListEntries(
      supplierId,
      siteId,
      _.uniq(lines.map((line) => line.inventoryItemId)),
    );
    return lines.map((line) => {
      const ofLine = entries.filter(
        (entry) => entry.inventoryItemId === line.inventoryItemId && (!line.uomId || entry.uomId === line.uomId),
      );
      if (ofLine.some((entry) => !entry.isBlocked)) return SourcingStatusValues.ON_SOURCE_LIST;
      return ofLine.length > 0 ? SourcingStatusValues.BLOCKED : SourcingStatusValues.NOT_LISTED;
    });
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

  // Removes a supplier item from a site's source list
  async deleteSiteItem(id: string): Promise<SuccessResponseDto> {
    const existing = await this.repository.findSiteItemById(id);
    if (!existing) throw new NotFoundException('Source list entry not found.');
    await this.repository.deleteSiteItem(id);
    return { success: true, message: "Item removed from the site's source list." };
  }

  // Deletes a supplier item a quotation's posting created, unless anything but those postings' records still points at it
  // — a price, purchasing data or a source list entry in any workspace; whether it did
  deleteQuotedIfUnused(supplierItemId: string): Promise<boolean> {
    return this.repository.deleteUnreferenced(supplierItemId, [supplierQuotationPostingChanges]);
  }

  // Keys a lead time by item and unit
  static leadTimeKey(item: { inventoryItemId: string; uomId: string }): string {
    return `${item.inventoryItemId}:${item.uomId}`;
  }

  // Writes site item settings; marking preferred first clears the flag from the item's other suppliers at that site
  private async applySiteItemSettings(
    supplierSiteItem: SupplierSourceListEntry,
    data: Partial<Pick<NewSupplierSourceListEntry, 'isPreferred' | 'isBlocked' | 'validFrom' | 'validTo'>>,
  ): Promise<SupplierSourceListEntry> {
    const update = Object.fromEntries(
      Object.entries(data).filter(([, value]) => value !== undefined),
    ) as Partial<NewSupplierSourceListEntry>;
    if (Object.keys(update).length === 0) return supplierSiteItem;
    if (update.isPreferred) {
      await this.repository.clearPreferredAtSite(
        supplierSiteItem.inventoryItemId,
        supplierSiteItem.siteId,
        supplierSiteItem.id,
      );
    }
    await this.repository.updateSiteItem(supplierSiteItem.id, update);
    return { ...supplierSiteItem, ...update } as SupplierSourceListEntry;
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

  // Rejects adding a supplier's items to a source list before the supplier is enrolled in the purchasing org
  private async assertEnrolled(supplierId: string): Promise<void> {
    if (await this.repository.isEnrolledInPurchasingOrg(supplierId)) return;
    throw new BadRequestException({
      label: 'Supplier Not Enrolled',
      detail: 'Enroll the supplier in this purchasing organization before adding its items to a source list.',
      errors: [{ field: 'supplierItemId', message: 'Supplier not enrolled' }],
    });
  }

  // Rejects a validity window that ends before it starts
  private static assertValidity(validFrom: string | null | undefined, validTo: string | null | undefined): void {
    if (!validFrom || !validTo || validTo >= validFrom) return;
    throw new BadRequestException({
      label: 'Invalid Validity',
      detail: 'The source list entry cannot end before it starts.',
      errors: [{ field: 'validTo', message: 'Before the start date' }],
    });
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
