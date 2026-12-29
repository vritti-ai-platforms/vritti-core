import {
  InventoryItemSupplierDto,
  SupplierItemDto,
  SupplierItemTableRowDto,
} from '@domain/suppliers/dto/entity/supplier.dto';
import { Injectable } from '@nestjs/common';
import { conditionValue, type FieldMap, FilterOperators, FilterProcessor, isUuid } from '@vritti/api-sdk/conditions';
import { CursorCodec, type KeysetOrderBy, KeysetProcessor, type TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, desc, eq, inArray, isNotNull, not, or, sql } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { compareKeys } from '@vritti/api-sdk/ordering';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import { formatISO } from 'date-fns';
import {
  categories,
  decimalsMessage,
  fitsDecimals,
  inventoryItemSourcingRules,
  inventoryItems,
  isPreferredSomewhere,
  isWholeMultiple,
  type NewSupplierItem,
  orderableQuantity,
  parties,
  SourcingRuleValues,
  type Supplier,
  type SupplierItem,
  supplierItems,
  supplierQuotationPostingChanges,
  suppliers,
  uom,
} from '@/db/schema';
import {
  type ItemUnitFactor,
  PurchasingDataSetHereValues,
  SupplierItemPurchasingDataRowDto,
} from '../dto/entity/supplier-item-purchasing-data-row.dto';
import type { AddSupplierItemDto } from '../dto/request/add-supplier-item.dto';
import type { BulkSetSupplierItemDefaultLeadTimeDto } from '../dto/request/bulk-set-supplier-item-default-lead-time.dto';
import type { BulkSetSupplierItemMinOrderDto } from '../dto/request/bulk-set-supplier-item-min-order.dto';
import type { BulkSetSupplierItemPurchasingDataDto } from '../dto/request/bulk-set-supplier-item-purchasing-data.dto';
import type { DeleteSitePurchasingDataDto } from '../dto/request/delete-site-purchasing-data.dto';
import type { DeleteSupplierItemPurchasingDataDto } from '../dto/request/delete-supplier-item-purchasing-data.dto';
import type { PurchasingDataTargetDto } from '../dto/request/purchasing-data-target.dto';
import type { SetSitePurchasingDataDto } from '../dto/request/set-site-purchasing-data.dto';
import type { SetSupplierItemPurchasingDataDto } from '../dto/request/set-supplier-item-purchasing-data.dto';
import type { UpdateSupplierItemDto } from '../dto/request/update-supplier-item.dto';
import { type AllowedSourcingRow, SourcingRulesDomainRepository } from '../repositories/sourcing-rules.repository';
import {
  type PurchasingDataAt,
  type PurchasingDataOf,
  type PurchasingTermsAt,
  purchasingDataSetHere,
  type SiteTermsAt,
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

type OrderQuantities = { minOrderQuantity?: number | null; orderMultiple?: number | null };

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
    supplierItemName: { column: supplierItems.supplierItemName, type: 'string' },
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
        const preferredSomewhere = isPreferredSomewhere(supplierItems.supplierId, supplierItems.inventoryItemId);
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
    supplierItemName: { column: supplierItems.supplierItemName, type: 'string' },
    uomSymbol: { column: uom.symbol, type: 'string' },
    minOrderQuantity: { column: supplierItems.minOrderQuantity, type: 'number' },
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
    SupplierItemsDomainService.assertNoSupplierNames(await this.requireSupplier(supplierId), data);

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
    await this.assertFitUnit(data.uomId, { minOrderQuantity: data.minOrderQuantity });

    const uomSymbol = await this.repository.findUomSymbol(data.uomId);
    const created = await this.repository.createSupplierItem({
      supplierId,
      inventoryItemId: data.inventoryItemId,
      supplierItemCode: data.supplierItemCode,
      supplierItemName: data.supplierItemName,
      originCountryCode: data.originCountryCode,
      minOrderQuantity: data.minOrderQuantity,
      defaultLeadTimeDays: data.defaultLeadTimeDays,
      uomId: data.uomId,
    });
    return {
      success: true,
      message: `"${inventoryItemName}" (${uomSymbol}) added to supplier.`,
      data: SupplierItemDto.from(created, inventoryItemName, uomSymbol),
    };
  }

  async updateItem(
    supplierId: string,
    supplierItemId: string,
    data: Omit<UpdateSupplierItemDto, 'supplierId' | 'supplierItemId'>,
  ): Promise<SuccessResponseDto> {
    SupplierItemsDomainService.assertNoSupplierNames(await this.requireSupplier(supplierId), data);
    const existing = await this.repository.findSupplierItemById(supplierItemId);
    if (!existing || existing.supplierId !== supplierId) {
      throw new NotFoundException('Supplier item not found.');
    }

    const update: Partial<NewSupplierItem> = {};
    if (data.supplierItemCode !== undefined) update.supplierItemCode = data.supplierItemCode ?? null;
    if (data.supplierItemName !== undefined) update.supplierItemName = data.supplierItemName ?? null;
    if (data.originCountryCode !== undefined) update.originCountryCode = data.originCountryCode;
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
      await this.assertFitUnit(update.uomId ?? existing.uomId, {
        minOrderQuantity: update.minOrderQuantity !== undefined ? update.minOrderQuantity : existing.minOrderQuantity,
      });
    }

    if (Object.keys(update).length === 0) {
      return { success: true, message: 'No changes to apply.' };
    }

    await this.repository.updateSupplierItem(supplierItemId, update);
    return { success: true, message: `"${existing.inventoryItemName}" (${existing.uomSymbol}) updated successfully.` };
  }

  // Sets the supplier item's own lead time, minimum order and delivery limits in the purchasing org; null follows the
  // organization default, and the supplier's buying terms for the delivery limits
  async setPurchasingData(dto: SetSupplierItemPurchasingDataDto, purchasingOrgId: string): Promise<SuccessResponseDto> {
    const item = await this.repository.findById(dto.supplierItemId);
    if (!item) throw new NotFoundException('Supplier item not found.');
    await this.assertFitUnit(item.uomId, { minOrderQuantity: dto.minOrderQuantity, orderMultiple: dto.orderMultiple });
    const siteId = dto.siteId ?? null;
    await this.database.runInTransaction(async () => {
      await this.repository.upsertPurchasingData({
        supplierItemId: dto.supplierItemId,
        purchasingOrganizationId: purchasingOrgId,
        siteId,
        leadTimeDays: dto.leadTimeDays,
        minOrderQuantity: dto.minOrderQuantity,
        orderMultiple: dto.orderMultiple,
        underDeliveryTolerancePct: dto.underDeliveryTolerancePct,
        // Any quantity or up to a percentage, never both
        overDeliveryTolerancePct: dto.unlimitedOverDelivery ? null : dto.overDeliveryTolerancePct,
        unlimitedOverDelivery:
          dto.unlimitedOverDelivery ?? (typeof dto.overDeliveryTolerancePct === 'number' ? false : undefined),
      });
      await this.assertMinimumsInMultiples([dto.supplierItemId], purchasingOrgId, siteId);
    });
    return { success: true, message: 'Purchasing data saved.' };
  }

  // Sets a site's own lead time, minimum order and delivery limits for one of the item's supplier items in a purchasing org serving it
  async setSitePurchasingData(dto: SetSitePurchasingDataDto, siteId: string): Promise<SuccessResponseDto> {
    await this.requireItemSupplierItem(dto.inventoryItemId, dto.supplierItemId);
    return this.setPurchasingData(
      {
        supplierItemId: dto.supplierItemId,
        siteId,
        leadTimeDays: dto.leadTimeDays,
        minOrderQuantity: dto.minOrderQuantity,
        orderMultiple: dto.orderMultiple,
        underDeliveryTolerancePct: dto.underDeliveryTolerancePct,
        overDeliveryTolerancePct: dto.overDeliveryTolerancePct,
        unlimitedOverDelivery: dto.unlimitedOverDelivery,
      },
      dto.purchasingOrganizationId,
    );
  }

  // Sets the supplier's items' own lead time or minimum order, each at its level; an omitted field is left as it is
  async bulkSetPurchasingData(
    dto: BulkSetSupplierItemPurchasingDataDto,
    purchasingOrgId: string,
  ): Promise<SuccessResponseDto> {
    if (dto.leadTimeDays === undefined && dto.minOrderQuantity === undefined && dto.orderMultiple === undefined) {
      throw new BadRequestException({
        label: 'Nothing to Set',
        detail: 'Set a lead time, a minimum order or an order multiple.',
      });
    }
    const items = await this.requireSupplierItems(dto.supplierId, _.map(dto.targets, 'supplierItemId'));
    await this.assertFitUnitsOf(_.map(items, 'id'), {
      minOrderQuantity: dto.minOrderQuantity,
      orderMultiple: dto.orderMultiple,
    });
    const values = {
      leadTimeDays: dto.leadTimeDays,
      minOrderQuantity: dto.minOrderQuantity,
      orderMultiple: dto.orderMultiple,
    };

    await this.database.runInTransaction(async () => {
      for (const [siteId, ids] of SupplierItemsDomainService.itemIdsByLevel(dto.targets)) {
        const withOwn = await this.repository.findItemIdsWithPurchasingData(ids, purchasingOrgId, siteId);
        await this.repository.updatePurchasingData(withOwn, purchasingOrgId, siteId, values);
        await this.repository.insertPurchasingData(
          _.difference(ids, withOwn).map((supplierItemId) => ({
            supplierItemId,
            purchasingOrganizationId: purchasingOrgId,
            siteId,
            ...values,
          })),
        );
        await this.assertMinimumsInMultiples(ids, purchasingOrgId, siteId);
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
    await this.assertFitUnitsOf(dto.supplierItemIds, { minOrderQuantity: dto.minOrderQuantity });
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

  // Returns one page of supplier items — one supplier's, or every supplier's of an inventory item — with the price, lead
  // time and minimum order in force in the purchasing org at the site and the scope each term comes from; the price per
  // display unit converts through the factors the caller resolves
  async findPurchasingDataForTable(
    of: PurchasingDataOf,
    at: PurchasingDataAt,
    state: TableState,
    resolveUnitFactors: (pairs: { inventoryItemId: string; uomId: string }[]) => Promise<ItemUnitFactor>,
  ): Promise<{ result: SupplierItemPurchasingDataRowDto[]; count: number }> {
    const { result, count } = await this.repository.findPurchasingDataForTable(
      of,
      at,
      SupplierItemsDomainService.tableOptions(state, SupplierItemsDomainService.purchasingDataFieldMap()),
    );
    const unitFactor = await resolveUnitFactors(
      result.flatMap((row) => [
        { inventoryItemId: row.inventoryItemId, uomId: row.uomId },
        { inventoryItemId: row.inventoryItemId, uomId: row.displayUomId },
      ]),
    );
    return { result: result.map((row) => SupplierItemPurchasingDataRowDto.fromRow(row, unitFactor)), count };
  }

  // Returns paginated supplier item options for select dropdowns and filters, each with the price in force
  findForSelect(
    query: SelectOptionsQueryDto,
    options?: {
      supplierId?: string;
      siteId?: string | null;
      purchaseOrderId?: string;
      purchasingOrganizationId?: string;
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

  // The legal entity's suppliers of the item; with a site in the table's context, only those supplying it to that site,
  // with their terms there in the purchasing org given (none without one)
  findSuppliersForItemAtContextSite(
    inventoryItemId: string,
    state: TableState,
    purchasingOrgId: string | null,
  ): Promise<{ result: InventoryItemSupplierDto[]; count: number }> {
    const siteId = SupplierItemsDomainService.purchasingDataSiteId(state) ?? null;
    const context = state.filters.context.filter((condition) => condition.field !== 'site');
    return this.findSuppliersForItem(
      inventoryItemId,
      { ...state, filters: { ...state.filters, context } },
      { onlyAtSite: siteId !== null },
      { siteId, purchasingOrgId },
    );
  }

  // Returns one page of the item's supplier items with their terms and price in force in the purchasing org at the site
  async findSuppliersForItem(
    inventoryItemId: string,
    state: TableState,
    options: { onlyAtSite?: boolean },
    at: PurchasingTermsAt,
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
      at,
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
    at: PurchasingTermsAt,
    cursor?: string,
  ): Promise<{
    edges: { cursor: string; node: InventoryItemSupplierDto }[];
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
  }> {
    const orderByEntries: (KeysetOrderBy & { key: string })[] = [
      { column: inventoryItemSourcingRules.sortKey, direction: 'asc', nulls: 'last', key: 'siteSortKey' },
      { column: supplierItems.createdAt, direction: 'desc', key: 'createdAt' },
      { column: supplierItems.id, direction: 'asc', key: 'id' },
    ];
    const orderBy = orderByEntries.map((e) => (e.direction === 'asc' ? asc(e.column) : desc(e.column)));
    const cursorWhere = cursor ? KeysetProcessor.buildAfter(orderByEntries, CursorCodec.decode(cursor)) : undefined;
    const where = and(eq(supplierItems.inventoryItemId, inventoryItemId), cursorWhere);

    const { rows, hasMore } = await this.repository.findSuppliersFeedKeyset({ where, orderBy, limit }, at);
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

  // Returns which suppliers sell each of the items, one row per supplier and item
  findSellersOf(inventoryItemIds: string[]): Promise<{ supplierId: string; inventoryItemId: string }[]> {
    if (inventoryItemIds.length === 0) return Promise.resolve([]);
    return this.repository.findSellersOf(_.uniq(inventoryItemIds));
  }

  // Returns the unit the supplier sells each item in at the site, keyed by inventory item
  async findSiteUnits(supplierId: string, siteId: string, inventoryItemIds: string[]): Promise<Map<string, string>> {
    if (inventoryItemIds.length === 0) return new Map();
    const rows = await this.repository.findSiteUnits(supplierId, siteId, [...new Set(inventoryItemIds)]);
    return new Map(rows.map((row) => [row.inventoryItemId, row.uomId]));
  }

  // The lead time and minimum order the supplier sells each item in each unit on in the purchasing org at the site, keyed
  // by termsKey: the site's own, else the purchasing org's for every site, else the organization default. Every
  // calculation reads them here. An item the supplier does not sell is left out; one it does not sell in the unit has the
  // lead time of a unit it does, and no order quantities
  async findTermsAtSite(
    supplierId: string,
    at: SiteTermsAt,
    items: { inventoryItemId: string; uomId: string }[],
  ): Promise<Map<string, SupplierItemTerms>> {
    if (items.length === 0) return new Map();
    const rows = await this.repository.findSiteTerms(supplierId, at, _.uniq(_.map(items, 'inventoryItemId')));
    const terms = new Map<string, SupplierItemTerms>();
    for (const item of items) {
      const ofItem = rows.filter((row) => row.inventoryItemId === item.inventoryItemId);
      const key = SupplierItemsDomainService.termsKey(item);
      const inUnit = ofItem.find((row) => row.uomId === item.uomId);
      if (inUnit) terms.set(key, _.pick(inUnit, ['leadTimeDays', 'minOrderQuantity', 'orderMultiple']));
      else if (ofItem.length > 0) {
        terms.set(key, { leadTimeDays: ofItem[0].leadTimeDays, minOrderQuantity: null, orderMultiple: null });
      }
    }
    return terms;
  }

  // The step the supplier sells one item in at the site, for every unit it sells the item in
  async findOrderMultiplesAtSite(
    supplierId: string,
    at: SiteTermsAt,
    inventoryItemId: string,
  ): Promise<{ uomId: string; orderMultiple: number | null }[]> {
    const rows = await this.repository.findSiteTerms(supplierId, at, [inventoryItemId]);
    return rows.map((row) => _.pick(row, ['uomId', 'orderMultiple']));
  }

  // Each supplier's lead time for one item at the site in the unit given, else in the unit findTermsAtSite falls back to,
  // keyed by supplier; a supplier that does not sell the item is left out
  async findLeadTimesBySupplier(
    supplierIds: string[],
    at: SiteTermsAt,
    inventoryItemId: string,
    uomId: string | undefined,
  ): Promise<Map<string, number | null>> {
    if (supplierIds.length === 0) return new Map();
    const rows = await this.repository.findSiteTermsForSuppliers(_.uniq(supplierIds), at, inventoryItemId);
    const leadTimes = new Map<string, number | null>();
    for (const [supplierId, ofSupplier] of Object.entries(_.groupBy(rows, 'supplierId'))) {
      const match = ofSupplier.find((row) => row.uomId === uomId) ?? ofSupplier[0];
      leadTimes.set(supplierId, match.leadTimeDays);
    }
    return leadTimes;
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
      if (ofLine.some((entry) => entry.rule === SourcingRuleValues.ALLOWED))
        return SourcingStatusValues.HAS_SOURCING_RULE;
      return ofLine.length > 0 ? SourcingStatusValues.BLOCKED : SourcingStatusValues.NOT_LISTED;
    });
  }

  // Returns the rule each item is preferred by at the site of the legal entity on its date — the first allowed one in
  // force then, by the item's order — keyed by inventory item
  async findPreferredAtSite(
    siteId: string,
    legalEntityId: string,
    items: { inventoryItemId: string; onDate?: string | null }[],
  ): Promise<Map<string, AllowedSourcingRow>> {
    if (items.length === 0) return new Map();
    const today = formatISO(new Date(), { representation: 'date' });
    const rules = await this.sourcingRules.findAllowedAtSite(
      siteId,
      legalEntityId,
      _.uniq(items.map((item) => item.inventoryItemId)),
    );
    return new Map(
      items.flatMap((item) => {
        const day = item.onDate ?? today;
        const [first] = rules
          .filter(
            (candidate) =>
              candidate.inventoryItemId === item.inventoryItemId &&
              SupplierItemsDomainService.inForceOn(candidate, day),
          )
          .sort((a, b) => compareKeys(a.sortKey ?? '', b.sortKey ?? ''));
        return first ? [[item.inventoryItemId, first] as const] : [];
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

  // Removes the supplier's items' purchasing data records in the purchasing org, each at one site or every site, so their
  // values fall back to the scope below
  async deletePurchasingData(
    dto: DeleteSupplierItemPurchasingDataDto,
    purchasingOrgId: string,
  ): Promise<SuccessResponseDto> {
    await this.requireSupplierItems(dto.supplierId, _.map(dto.targets, 'supplierItemId'));
    await this.database.runInTransaction(async () => {
      for (const [siteId, ids] of SupplierItemsDomainService.itemIdsByLevel(dto.targets)) {
        await this.repository.deletePurchasingData(ids, purchasingOrgId, siteId);
      }
    });
    return { success: true, message: `Purchasing data removed for ${pluralize('item', dto.targets.length, true)}.` };
  }

  // Removes a site's own lead time and minimum order for one of the item's supplier items in a purchasing org, so they
  // fall back to the purchasing org's for every site
  async deleteSitePurchasingData(dto: DeleteSitePurchasingDataDto, siteId: string): Promise<SuccessResponseDto> {
    await this.requireItemSupplierItem(dto.inventoryItemId, dto.supplierItemId);
    await this.repository.deletePurchasingData([dto.supplierItemId], dto.purchasingOrganizationId, siteId);
    return { success: true, message: 'Site purchasing data removed.' };
  }

  // Deletes a supplier item a quotation's posting created unless anything else points at it; whether it did
  deleteQuotedIfUnused(supplierItemId: string): Promise<boolean> {
    return this.repository.deleteUnreferenced(supplierItemId, [supplierQuotationPostingChanges]);
  }

  // Keys an item's terms by item and unit
  static termsKey(item: { inventoryItemId: string; uomId: string }): string {
    return `${item.inventoryItemId}:${item.uomId}`;
  }

  // Rejects an order quantity with more decimals than the unit takes
  private async assertFitUnit(uomId: string, quantities: OrderQuantities): Promise<void> {
    const unit = await this.repository.findUnit(uomId);
    if (!unit) throw new NotFoundException('Unit not found.');
    SupplierItemsDomainService.assertFitUnits([unit], quantities);
  }

  // Rejects an order quantity with more decimals than any of the supplier items' units takes
  private async assertFitUnitsOf(supplierItemIds: string[], quantities: OrderQuantities): Promise<void> {
    SupplierItemsDomainService.assertFitUnits(await this.repository.findUnitsOf(supplierItemIds), quantities);
  }

  // Rejects a minimum order in force that is not a whole number of the order multiples in force
  private async assertMinimumsInMultiples(
    supplierItemIds: string[],
    purchasingOrgId: string,
    siteId: string | null,
  ): Promise<void> {
    const terms = await this.repository.findOrderTerms(supplierItemIds, purchasingOrgId, siteId);
    const wrong = terms.find((item) => !isWholeMultiple(item.minOrderQuantity ?? 0, item.orderMultiple));
    if (!wrong) return;
    const { inventoryItemName, uomSymbol, minOrderQuantity, orderMultiple } = wrong;
    throw new BadRequestException({
      label: 'Minimum Is Not a Multiple',
      detail: `"${inventoryItemName}" is sold in multiples of ${orderMultiple} ${uomSymbol}, so a minimum order of ${minOrderQuantity} ${uomSymbol} can never be ordered. The next one up is ${orderableQuantity(0, wrong)} ${uomSymbol}.`,
      errors: [{ field: 'minOrderQuantity', message: `Must be a multiple of ${orderMultiple} ${uomSymbol}` }],
    });
  }

  // The supplier item, refusing one that does not sell the inventory item
  private async requireItemSupplierItem(inventoryItemId: string, supplierItemId: string): Promise<void> {
    const item = await this.repository.findById(supplierItemId);
    if (!item || item.inventoryItemId !== inventoryItemId) throw new NotFoundException('Supplier item not found.');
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

  // A supplier item with any price history cannot be deleted — the history is kept, so only an unpriced item goes
  private async assertUnpriced(supplierItemIds: string[]): Promise<void> {
    const { prices, purchasingOrgs } = await this.repository.countPrices(supplierItemIds);
    if (prices === 0) return;
    throw new ConflictException({
      label: 'Item Has Prices',
      detail: `${supplierItemIds.length === 1 ? 'This item has' : 'These items have'} ${pluralize('price', prices, true)} across ${pluralize('purchasing organization', purchasingOrgs, true)}. Price history is kept, so only an item that was never priced can be deleted.`,
    });
  }

  // Rejects each order quantity with more decimals than one of the units takes, on its field
  private static assertFitUnits(units: { symbol: string; decimals: number }[], quantities: OrderQuantities): void {
    const errors = Object.entries(quantities).flatMap(([field, quantity]) => {
      const unit = quantity == null ? undefined : units.find(({ decimals }) => !fitsDecimals(quantity, decimals));
      return unit ? [{ field, message: decimalsMessage(unit.symbol, unit.decimals) }] : [];
    });
    if (errors.length === 0) return;
    throw new BadRequestException({
      label: 'Too Many Decimals',
      detail: `${_.uniq(_.map(errors, 'message')).join('. ')}.`,
      errors,
    });
  }

  // One of our own sites ships our items under our own names, so its items take no supplier code or name
  private static assertNoSupplierNames(
    supplier: Pick<Supplier, 'supplyingSiteId'>,
    data: { supplierItemCode?: string | null; supplierItemName?: string | null },
  ): void {
    if (!supplier.supplyingSiteId) return;
    const message = 'An internal supplier ships our own items under their own names';
    const errors = [
      ...(data.supplierItemCode ? [{ field: 'supplierItemCode', message }] : []),
      ...(data.supplierItemName ? [{ field: 'supplierItemName', message }] : []),
    ];
    if (errors.length === 0) return;
    throw new BadRequestException({
      label: 'No Supplier Code or Name',
      detail: 'This supplier is one of our own sites; its items keep our own code and name.',
      errors,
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

  // Builds the field map of a supplier's purchasing data table at a level: one site, or every site
  private static purchasingDataFieldMap(): FieldMap {
    return {
      inventoryItemName: { column: inventoryItems.name, type: 'string' },
      supplierName: { column: parties.displayName, type: 'string' },
      supplierCode: { column: suppliers.code, type: 'string' },
      supplierItemCode: { column: supplierItems.supplierItemCode, type: 'string' },
      supplierItemName: { column: supplierItems.supplierItemName, type: 'string' },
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
          decimals: uom.decimals,
          minOrderQuantity: supplierItems.minOrderQuantity,
        },
      },
      orderBy: { default: 'name', allowed: { name: inventoryItems.name, sku: inventoryItems.sku } },
    };
  }
}
