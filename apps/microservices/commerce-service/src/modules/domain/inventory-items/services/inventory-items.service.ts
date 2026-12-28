import { Injectable, Logger } from '@nestjs/common';
import {
  compareMoney,
  type FieldMap,
  FilterOperators,
  FilterProcessor,
  type SearchState,
  type SortCondition,
} from '@vritti/api-sdk/conditions';
import {
  CursorCodec,
  type KeysetOrderBy,
  KeysetProcessor,
  keysetSignature,
  type TableFilters,
  type TableState,
} from '@vritti/api-sdk/data-table';
import { and, asc, Column, desc, eq, is, not } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { CurrencyAmountDto, type CurrencyCode } from '@vritti/api-sdk/money';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  requestsAdditional,
  type SelectOptionsQueryDto,
  type SelectQueryResult,
  selectPageOptions,
} from '@vritti/api-sdk/select';
import {
  figureUnitIds,
  type ItemFigures,
  inventoryItemSites,
  inventoryItems,
  itemFigureEntries,
  SiteItemStatusValues,
  siteItemStockValue,
  siteStockStatusMatchesSql,
  stockStatusCondition,
  stockStatusReadsOnOrder,
  storedItemFigures,
} from '@/db/schema';
import { InventoryItemDto } from '../dto/entity/inventory-item.dto';
import { InventoryItemDetailDto } from '../dto/entity/inventory-item-detail.dto';
import { LegalEntityInventoryItemCountsDto } from '../dto/entity/legal-entity-inventory-item-counts.dto';
import { OrgInventoryItemCountsDto } from '../dto/entity/org-inventory-item-counts.dto';
import { PackageMaterialCandidateRowDto } from '../dto/entity/package-material-candidate-row.dto';
import type { SiteStockTableItemDto } from '../dto/entity/scoped-inventory-item.dto';
import { SiteInventoryItemCountsDto } from '../dto/entity/site-inventory-item-counts.dto';
import { SiteItemCandidateRowDto } from '../dto/entity/site-item-candidate-row.dto';
import type { CreateInventoryItemDto } from '../dto/request/create-inventory-item.dto';
import type { UpdateInventoryItemDto } from '../dto/request/update-inventory-item.dto';
import {
  carriedAtSitesSql,
  type InventoryItemSelectFilters,
  InventoryItemsDomainRepository,
  type PurchaseCandidateRow,
  type PurchaseCandidateScope,
  packageMaterialFreeStock,
  purchaseCandidateStock,
  type SiteInventoryItemSelectFilters,
  type SiteInventoryItemSelectResult,
  type SupplierSiteInventoryItemSelectFilters,
  siteStockTableStock,
  stockHeldUnderLocationsSql,
} from '../repositories/inventory-items.repository';

interface InventoryItemsFeedQuery {
  filters: TableFilters;
  search?: SearchState | null;
  sort?: SortCondition[];
  limit?: number;
  cursor?: string;
}

@Injectable()
export class InventoryItemsDomainService {
  private readonly logger = new Logger(InventoryItemsDomainService.name);

  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    name: { column: inventoryItems.name, type: 'string' },
    sku: { column: inventoryItems.sku, type: 'string' },
  };
  private static readonly PACKAGE_MATERIAL_SORT_FIELD_MAP: FieldMap = {
    ...InventoryItemsDomainService.SEARCH_FIELD_MAP,
    freeStock: { column: packageMaterialFreeStock, type: 'number' },
  };
  private static readonly FILTER_FIELD_MAP: FieldMap = {
    type: { column: inventoryItems.type, type: 'string' },
    tracking: { column: inventoryItems.tracking, type: 'string' },
    categoryId: { column: inventoryItems.categoryId, type: 'string' },
    uomId: { column: inventoryItems.uomId, type: 'string' },
  };

  // The site stock table's filters: the item name, the stock status, and the locations holding the stock, a
  // picked location including everything below it
  private static readonly SITE_FILTER_FIELD_MAP: FieldMap = {
    ...InventoryItemsDomainService.FILTER_FIELD_MAP,
    name: { column: inventoryItems.name, type: 'string' },
    stockStatus: {
      multiExpression: (values, operator) => {
        const matches = siteStockStatusMatchesSql(values, siteStockTableStock);
        return operator === FilterOperators.IS_NOT_ANY_OF ? not(matches) : matches;
      },
      type: 'string',
    },
    locationId: {
      multiExpression: (values, operator) => {
        const held = stockHeldUnderLocationsSql(values.map(String));
        return operator === FilterOperators.IS_NOT_ANY_OF ? not(held) : held;
      },
      type: 'string',
    },
    purchasingGroupId: { column: inventoryItemSites.purchasingGroupId, type: 'string' },
  };

  // The legal entity's master-item filters: the sites carrying the item
  private static readonly LE_FILTER_FIELD_MAP: FieldMap = {
    ...InventoryItemsDomainService.FILTER_FIELD_MAP,
    siteId: {
      multiExpression: (values, operator) => {
        const carried = carriedAtSitesSql(values.map(String));
        return operator === FilterOperators.IS_NOT_ANY_OF ? not(carried) : carried;
      },
      type: 'string',
    },
  };

  // A purchase's candidate table's filters: the stock status at the purchase's site, and the item's own fields
  private static readonly CANDIDATE_FILTER_FIELD_MAP: FieldMap = {
    ...InventoryItemsDomainService.FILTER_FIELD_MAP,
    stockStatus: {
      multiExpression: (values, operator) => {
        const matches = siteStockStatusMatchesSql(values, purchaseCandidateStock);
        return operator === FilterOperators.IS_NOT_ANY_OF ? not(matches) : matches;
      },
      type: 'string',
    },
  };

  // The site's Add Items table: its context bar's categories and its panel's item type
  private static readonly SITE_CANDIDATE_FILTER_FIELD_MAP: FieldMap = {
    categoryIds: { column: inventoryItems.categoryId, type: 'string' },
    type: InventoryItemsDomainService.FILTER_FIELD_MAP.type,
  };

  constructor(private readonly repository: InventoryItemsDomainRepository) {}

  async create(data: CreateInventoryItemDto): Promise<CreateResponseDto<{ id: string; sku: string }>> {
    const entity = await this.repository.create({
      name: data.name,
      sku: data.sku,
      type: data.type,
      ...(data.tracking ? { tracking: data.tracking } : {}),
      ...(data.pickStrategy ? { pickStrategy: data.pickStrategy } : {}),
      categoryId: data.categoryId,
      description: data.description,
      uomId: data.uomId,
      displayUomId: data.uomId,
      cascadeUnits: data.cascadeUnits ?? false,
      commodityCode: data.commodityCode,
      taxClassId: data.taxClassId,
    });
    this.logger.log(`Created inventory item: ${entity.name} (${entity.sku})`);
    return {
      success: true,
      message: `Inventory item "${entity.name}" (${entity.sku}) created successfully.`,
      data: { id: entity.id, sku: entity.sku },
    };
  }

  // Updates an inventory item. Tracking is set at creation and cannot be changed; a display unit left on the primary unit
  // follows it when the primary unit changes, and any other must be one of the units the item transacts in
  async update(id: string, data: Omit<UpdateInventoryItemDto, 'id'>): Promise<SuccessResponseDto> {
    const existing = await this.repository.findById(id);
    if (!existing) throw new NotFoundException('Inventory item not found.');
    const uomId = data.uomId ?? existing.uomId;
    const displayUomId =
      data.displayUomId ?? (existing.displayUomId === existing.uomId ? uomId : existing.displayUomId);

    if (data.uomId && data.uomId !== existing.uomId) {
      if (await this.repository.hasStockUnitFigures(id)) {
        throw new BadRequestException({
          label: 'Stock Unit Locked',
          detail: `"${existing.name}" already has stock or records in its stock unit.`,
          errors: [{ field: 'uomId', message: 'Stock unit already in use' }],
        });
      }
      const inexact = await this.repository.findInexactConversionSymbols(id, data.uomId);
      if (inexact.length > 0) {
        throw new BadRequestException({
          label: 'Conversions Not Exact',
          detail: `The item's ${pluralize('conversion', inexact.length)} to ${inexact.join(', ')} would not come to a whole number of the new primary unit, or to 3 decimals where it takes decimals. Update the ${pluralize('conversion', inexact.length)} first.`,
          errors: [{ field: 'uomId', message: "Its conversions don't fit this unit" }],
        });
      }
    }

    if (displayUomId !== uomId && (displayUomId !== existing.displayUomId || uomId !== existing.uomId)) {
      const allowedUomIds = await this.repository.findAllowedUomIdsFor(id, uomId);
      if (!allowedUomIds.includes(displayUomId)) {
        throw new BadRequestException({
          label: 'Unit Not Allowed',
          detail: "The display unit must be the item's primary unit or one it converts to.",
          errors: [{ field: 'displayUomId', message: "Not one of the item's units" }],
        });
      }
    }

    const figures = await this.storedFigures(data);
    const weight = figures.weight === undefined ? existing.weight : figures.weight;
    const netWeight = figures.netWeight === undefined ? existing.netWeight : figures.netWeight;
    if (weight !== null && netWeight !== null && netWeight > weight) {
      throw new BadRequestException({
        label: 'Net Weight Above Gross',
        detail: `"${existing.name}" weighs ${weight} g with its packaging, so its contents cannot weigh ${netWeight} g.`,
        errors: [{ field: 'netWeight', message: 'Must not be above the weight' }],
      });
    }

    const updated = await this.repository.update(id, { ...data, ...figures, displayUomId });
    this.logger.log(`Updated inventory item: ${updated.name} (${updated.sku})`);
    return {
      success: true,
      message: `Inventory item "${updated.name}" updated successfully.`,
    };
  }

  // Returns a single inventory item with its units, what it weighs and measures as entered, and whether it can be deleted
  async findById(id: string): Promise<InventoryItemDetailDto> {
    const entity = await this.repository.findByIdWithUomAndCategory(id);
    if (!entity) throw new NotFoundException('Inventory item not found.');
    const [referencedIds, units] = await Promise.all([
      this.repository.findReferencedIds([id]),
      this.repository.findFigureUnits(figureUnitIds([entity])),
    ]);
    return InventoryItemDetailDto.fromDetail(entity, itemFigureEntries(entity, units), !referencedIds.has(id));
  }

  // Returns paginated, filtered, and sorted inventory items for the data table
  findForTable(state: TableState): Promise<{ result: InventoryItemDto[]; count: number }> {
    return this.findMasterTable(state, InventoryItemsDomainService.FILTER_FIELD_MAP);
  }

  // Returns paginated inventory items scoped to a single category (for the category detail items table)
  async findForTableByCategory(
    categoryId: string,
    state: TableState,
  ): Promise<{ result: InventoryItemDto[]; count: number }> {
    const filterWhere = FilterProcessor.buildWhere(state.filters, InventoryItemsDomainService.FILTER_FIELD_MAP);
    const searchWhere = FilterProcessor.buildSearch(state.search, InventoryItemsDomainService.SEARCH_FIELD_MAP);
    const where = and(eq(inventoryItems.categoryId, categoryId), filterWhere, searchWhere);
    const orderBy = FilterProcessor.buildOrderBy(state.sort, {
      ...InventoryItemsDomainService.SEARCH_FIELD_MAP,
      ...InventoryItemsDomainService.FILTER_FIELD_MAP,
    });
    const { limit = 20, offset = 0 } = state.pagination;

    const { result: rows, count } = await this.repository.findAllWithUom({
      where,
      orderBy: orderBy.length > 0 ? orderBy : [desc(inventoryItems.createdAt)],
      limit,
      offset,
    });

    return {
      result: rows.map((row) => InventoryItemDto.from(row)),
      count,
    };
  }

  // Org-wide master list (no site filter). Same table shape as findForTable; RLS scopes to org.
  async findForOrgTable(state: TableState): Promise<{ result: InventoryItemDto[]; count: number }> {
    return this.findForTable(state);
  }

  // The master list a legal entity reads, narrowed to the items a picked site carries
  findForLegalEntityTable(state: TableState): Promise<{ result: InventoryItemDto[]; count: number }> {
    return this.findMasterTable(state, InventoryItemsDomainService.LE_FILTER_FIELD_MAP);
  }

  // Every master item with how the site carries it, the stock it holds by location, its value in the site's currency,
  // where that stock sits against the levels and the ratios to its display unit; RLS narrows everything to the request's
  // site
  async findForSiteStockTable(
    state: TableState,
    leCurrencyCode: CurrencyCode,
  ): Promise<{ result: SiteStockTableItemDto[]; count: number }> {
    const filterFields: FieldMap = {
      ...InventoryItemsDomainService.SITE_FILTER_FIELD_MAP,
      stockValue: { moneyExpression: compareMoney(siteItemStockValue, leCurrencyCode), type: 'number' },
    };
    const orderBy = FilterProcessor.buildOrderBy(state.sort, {
      ...InventoryItemsDomainService.SEARCH_FIELD_MAP,
      ...InventoryItemsDomainService.FILTER_FIELD_MAP,
    });
    const { limit = 20, offset = 0 } = state.pagination;

    const { result, count } = await this.repository.findForSiteStockTable({
      withOnOrder: stockStatusReadsOnOrder(stockStatusCondition(state.filters).options),
      where: and(
        FilterProcessor.buildWhere(state.filters, filterFields),
        FilterProcessor.buildSearch(state.search, InventoryItemsDomainService.SEARCH_FIELD_MAP),
      ),
      orderBy: orderBy.length > 0 ? orderBy : [desc(inventoryItems.createdAt)],
      limit,
      offset,
    });

    return {
      result: result.map((row) => ({
        ...InventoryItemDto.from(row),
        atSite: row.atSite,
        siteItemStatus: row.siteItemStatus,
        blockedReason: row.blockedReason,
        replenishment: row.replenishment,
        reorderPoint: row.reorderPoint,
        safetyStock: row.safetyStock,
        maxStock: row.maxStock,
        onHand: row.onHand,
        stockValue: CurrencyAmountDto.from(row.stockValue, leCurrencyCode),
        stockStatus: row.stockStatus,
        locations: row.locations,
        displayUnitRatios: row.displayUnitRatios,
        inTransit: row.inTransit,
        onPoPrimaryQty: row.onPoPrimaryQty,
        requestedPrimaryQty: row.requestedPrimaryQty,
        committedPrimaryQty: row.committedPrimaryQty,
        purchasingGroupId: row.purchasingGroupId,
        purchasingGroupName: row.purchasingGroupName,
        purchasingGroupCode: row.purchasingGroupCode,
        canDelete: row.canDelete,
      })),
      count,
    };
  }

  // Returns a page of a purchase's candidates — the items its site carries that it does not hold yet — filtered, searched
  // and ordered by the table's state
  findPurchaseCandidatesForTable(
    scope: PurchaseCandidateScope,
    state: TableState,
  ): Promise<{ result: PurchaseCandidateRow[]; count: number }> {
    const orderBy = FilterProcessor.buildOrderBy(state.sort, {
      ...InventoryItemsDomainService.SEARCH_FIELD_MAP,
      ...InventoryItemsDomainService.FILTER_FIELD_MAP,
    });
    const { limit = 20, offset = 0 } = state.pagination;
    return this.repository.findPurchaseCandidates(scope, {
      withOnOrder: stockStatusReadsOnOrder(stockStatusCondition(state.filters).options),
      where: and(
        FilterProcessor.buildWhere(state.filters, InventoryItemsDomainService.CANDIDATE_FILTER_FIELD_MAP),
        FilterProcessor.buildSearch(state.search, InventoryItemsDomainService.SEARCH_FIELD_MAP),
      ),
      orderBy: orderBy.length > 0 ? orderBy : [asc(inventoryItems.name)],
      limit,
      offset,
    });
  }

  // Returns a page of the organization's items the request's site does not carry yet, filtered by category and type,
  // searched by name and SKU and ordered by name unless the table's state says otherwise
  async findSiteCandidatesForTable(state: TableState): Promise<{ result: SiteItemCandidateRowDto[]; count: number }> {
    const orderBy = FilterProcessor.buildOrderBy(state.sort, InventoryItemsDomainService.SEARCH_FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;
    const { result, count } = await this.repository.findSiteCandidates({
      where: and(
        FilterProcessor.buildWhere(state.filters, InventoryItemsDomainService.SITE_CANDIDATE_FILTER_FIELD_MAP),
        FilterProcessor.buildSearch(state.search, InventoryItemsDomainService.SEARCH_FIELD_MAP),
      ),
      orderBy: [...(orderBy.length > 0 ? orderBy : [asc(inventoryItems.name)]), asc(inventoryItems.id)],
      limit,
      offset,
    });
    return { result: result.map((row) => SiteItemCandidateRowDto.from(row)), count };
  }

  // Returns a page of the packaging material a package of the order can take, each with its free stock at the site and
  // how much the package already holds, searched and ordered by the table's state, by name unless it says otherwise
  async findPackageMaterialCandidatesForTable(
    orderId: string,
    packageId: string,
    state: TableState,
  ): Promise<{ result: PackageMaterialCandidateRowDto[]; count: number }> {
    const orderBy = FilterProcessor.buildOrderBy(
      state.sort,
      InventoryItemsDomainService.PACKAGE_MATERIAL_SORT_FIELD_MAP,
    );
    const { limit = 20, offset = 0 } = state.pagination;
    const { result, count } = await this.repository.findPackageMaterialCandidates(orderId, packageId, {
      where: FilterProcessor.buildSearch(state.search, InventoryItemsDomainService.SEARCH_FIELD_MAP),
      orderBy: [...(orderBy.length > 0 ? orderBy : [asc(inventoryItems.name)]), asc(inventoryItems.id)],
      limit,
      offset,
    });
    return { result: result.map((row) => PackageMaterialCandidateRowDto.from(row)), count };
  }

  // Returns the UOMs each of the items can transact in, keyed by item
  findAllowedUomIdsForItems(inventoryItemIds: string[]): Promise<Map<string, string[]>> {
    return this.repository.findAllowedUomIdsForItems(inventoryItemIds);
  }

  // Counts an inventory item's UOM conversions, MRPs and suppliers, one per tab of the org's detail page
  async findOrgCounts(id: string): Promise<OrgInventoryItemCountsDto> {
    return OrgInventoryItemCountsDto.from(await this.repository.findOrgCountsOrThrow(id));
  }

  // Counts an inventory item's suppliers and MRPs, one per tab of a legal entity's detail page
  async findLegalEntityCounts(id: string): Promise<LegalEntityInventoryItemCountsDto> {
    return LegalEntityInventoryItemCountsDto.from(await this.repository.findLegalEntityCountsOrThrow(id));
  }

  // Counts the rows each tab of a site's inventory item detail page lists
  async findSiteCounts(id: string): Promise<SiteInventoryItemCountsDto> {
    return SiteInventoryItemCountsDto.from(await this.repository.findSiteCountsOrThrow(id));
  }

  // Returns a keyset/cursor Relay connection of inventory items for infinite feeds (mobile / GraphQL).
  async findForFeed(query: InventoryItemsFeedQuery): Promise<{
    edges: { cursor: string; node: InventoryItemDto }[];
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
  }> {
    const filterWhere = FilterProcessor.buildWhere(query.filters, InventoryItemsDomainService.FILTER_FIELD_MAP);
    const searchWhere = FilterProcessor.buildSearch(query.search, InventoryItemsDomainService.SEARCH_FIELD_MAP);
    const baseWhere = and(filterWhere, searchWhere);

    const fieldMap: FieldMap = {
      ...InventoryItemsDomainService.SEARCH_FIELD_MAP,
      ...InventoryItemsDomainService.FILTER_FIELD_MAP,
    };
    const sortEntries: (KeysetOrderBy & { key: string })[] = (query.sort ?? []).flatMap((s) => {
      const def = fieldMap[s.field];
      // A keyset cursor reads a real column's value, so only plain columns can be sort keys here
      if (!def || !('column' in def) || !is(def.column, Column)) return [];
      return [{ column: def.column, direction: s.direction, key: s.field }];
    });
    const orderByEntries: (KeysetOrderBy & { key: string })[] =
      sortEntries.length > 0
        ? [...sortEntries, { column: inventoryItems.id, direction: 'asc', key: 'id' }]
        : [
            {
              column: inventoryItems.createdAt,
              direction: 'desc',
              key: 'createdAt',
            },
            { column: inventoryItems.id, direction: 'asc', key: 'id' },
          ];
    const orderBy = orderByEntries.map((e) => (e.direction === 'asc' ? asc(e.column) : desc(e.column)));
    const signature = keysetSignature(orderByEntries);

    const cursorWhere = query.cursor
      ? KeysetProcessor.buildAfter(orderByEntries, CursorCodec.decode(query.cursor, signature))
      : undefined;
    const where = and(baseWhere, cursorWhere);

    const limit = query.limit ?? 20;
    const { rows, hasMore } = await this.repository.findKeysetWithUom({
      where: where || undefined,
      orderBy,
      limit,
    });

    // One opaque keyset cursor per row (Relay edge cursor); values read by JS accessor key.
    const edges = rows.map((row) => ({
      cursor: CursorCodec.encode(
        orderByEntries.map((e) => (row as Record<string, unknown>)[e.key]),
        signature,
      ),
      node: InventoryItemDto.from(row),
    }));

    return {
      edges,
      pageInfo: {
        hasNextPage: hasMore,
        endCursor: edges.length > 0 ? edges[edges.length - 1].cursor : null,
      },
    };
  }

  // Returns inventory item options with their primary unit, leaving out the items a site carries or a supplier has in
  // every unit when one is named
  findForSelect(query: SelectOptionsQueryDto, filters: InventoryItemSelectFilters): Promise<SelectQueryResult> {
    return this.repository.findForSelectOptions(selectPageOptions(query), filters);
  }

  // Returns a site's inventory item options with their stock there, valued in the legal entity's currency when
  // stockValue is asked for; the ones whose purchasing the site has blocked come disabled
  async findForSiteSelect(
    query: SelectOptionsQueryDto,
    filters: SiteInventoryItemSelectFilters,
    leCurrencyCode: CurrencyCode,
  ): Promise<SiteInventoryItemSelectResult> {
    return this.withSiteStock(
      query,
      await this.repository.findForSiteSelectOptions(selectPageOptions(query), filters),
      leCurrencyCode,
    );
  }

  // Returns a site's inventory item options for a supplier, each marked when the supplier has it set up there, with the
  // site picker's stock
  async findForSupplierSiteSelect(
    query: SelectOptionsQueryDto,
    filters: SupplierSiteInventoryItemSelectFilters,
    leCurrencyCode: CurrencyCode,
  ): Promise<SiteInventoryItemSelectResult> {
    return this.withSiteStock(
      query,
      await this.repository.findForSupplierSiteSelectOptions(selectPageOptions(query), filters),
      leCurrencyCode,
    );
  }

  // Returns the UOM IDs the given item can transact in: primary + per-item conversions + globally derivable family
  async findAllowedUomIds(inventoryItemId: string): Promise<{
    name: string;
    uomId: string;
    uomDecimals: number;
    displayUomId: string;
    cascadeUnits: boolean;
    allowedUomIds: string[];
  }> {
    const entity = await this.repository.findByIdWithUomAndCategory(inventoryItemId);
    if (!entity) throw new NotFoundException('Inventory item not found.');
    const allowedUomIds = await this.repository.findAllowedUomIds(inventoryItemId);
    return {
      name: entity.name,
      uomId: entity.uomId,
      uomDecimals: entity.uomDecimals,
      displayUomId: entity.displayUomId,
      cascadeUnits: entity.cascadeUnits,
      allowedUomIds,
    };
  }

  // Deletes an inventory item; throws ConflictException if referenced
  async delete(id: string): Promise<SuccessResponseDto> {
    const existing = await this.repository.findById(id);
    if (!existing) throw new NotFoundException('Inventory item not found.');

    const refs = await this.repository.countReferences(id);
    const refLabels: [number, string][] = [
      [refs.stockAdjustments, 'stock adjustment'],
      [refs.purchaseOrderItems, 'purchase order item'],
      [refs.packagingTypeItems, 'packaging type'],
    ];
    const parts = refLabels.filter(([n]) => n > 0).map(([n, label]) => `${n} ${pluralize(label, n)}`);
    if (parts.length > 0) {
      throw new ConflictException({
        label: 'Inventory Item In Use',
        detail: `Cannot delete "${existing.name}" — it is referenced by ${parts.join(', ')}. Remove those references first.`,
      });
    }

    await this.repository.delete(id);
    this.logger.log(`Deleted inventory item: ${existing.name} (${id})`);
    return {
      success: true,
      message: `Inventory item "${existing.name}" deleted successfully.`,
    };
  }

  // Returns paginated, filtered, and sorted master items, filtered through the scope's fields
  private async findMasterTable(
    state: TableState,
    filterFields: FieldMap,
  ): Promise<{ result: InventoryItemDto[]; count: number }> {
    const filterWhere = FilterProcessor.buildWhere(state.filters, filterFields);
    const searchWhere = FilterProcessor.buildSearch(state.search, InventoryItemsDomainService.SEARCH_FIELD_MAP);
    const where = and(filterWhere, searchWhere);
    const orderBy = FilterProcessor.buildOrderBy(state.sort, {
      ...InventoryItemsDomainService.SEARCH_FIELD_MAP,
      ...InventoryItemsDomainService.FILTER_FIELD_MAP,
    });
    const { limit = 20, offset = 0 } = state.pagination;

    const { result: rows, count } = await this.repository.findAllWithUom({
      where: where || undefined,
      orderBy: orderBy.length > 0 ? orderBy : [desc(inventoryItems.createdAt)],
      limit,
      offset,
    });

    const dtos = rows.map((row) => InventoryItemDto.from(row));

    return { result: dtos, count };
  }

  // Disables the options whose purchasing the site has blocked and, when stockValue is asked for, turns the stock's value
  // in minor units of the legal entity's currency into an amount in it
  private withSiteStock(
    query: SelectOptionsQueryDto,
    result: SiteInventoryItemSelectResult,
    leCurrencyCode: CurrencyCode,
  ): SiteInventoryItemSelectResult {
    const valued = requestsAdditional(query, 'stockValue');
    return {
      ...result,
      options: result.options.map((option) => ({
        ...option,
        disabled: option.additionals?.siteItemStatus === SiteItemStatusValues.BLOCKED,
        ...(valued && {
          additionals: {
            ...option.additionals,
            stockValue: CurrencyAmountDto.from(BigInt(option.additionals?.stockValueMinor ?? '0'), leCurrencyCode),
          },
        }),
      })),
    };
  }

  // What an item was entered to weigh and measure as it is kept, or a refusal naming what is wrong with it
  private async storedFigures(entered: Partial<ItemFigures>): Promise<Partial<ItemFigures>> {
    const units = await this.repository.findFigureUnits(figureUnitIds([entered]));
    const { figures, errors } = storedItemFigures(entered, units);
    if (errors.length === 0) return figures;
    throw new BadRequestException({
      label: 'Check the Figures',
      detail: "Some of what the item weighs or measures can't be kept as entered.",
      errors,
    });
  }
}
