import type { BlockSiteItemDto } from '@commerce/inventory-item-sites/dto/request/block-site-item.dto';
import type { BulkBlockSiteItemsDto } from '@commerce/inventory-item-sites/dto/request/bulk-block-site-items.dto';
import type { BulkCreateSiteItemsDto } from '@commerce/inventory-item-sites/dto/request/bulk-create-site-items.dto';
import type { BulkSetSiteItemsPurchasingGroupDto } from '@commerce/inventory-item-sites/dto/request/bulk-set-site-items-purchasing-group.dto';
import type { BulkSiteItemsDto } from '@commerce/inventory-item-sites/dto/request/bulk-site-items.dto';
import type { CreateSiteInventoryItemDto } from '@commerce/inventory-item-sites/dto/request/create-inventory-item.dto';
import type { CreateInventoryItemLocationDto } from '@commerce/inventory-item-sites/dto/request/create-inventory-item-location.dto';
import type { CreateSiteItemDto } from '@commerce/inventory-item-sites/dto/request/create-site-item.dto';
import type { ReplenishmentDto } from '@commerce/inventory-item-sites/dto/request/replenishment.dto';
import type { SetValuationDto } from '@commerce/inventory-item-sites/dto/request/set-valuation.dto';
import type { UpdateSiteInventoryItemDto } from '@commerce/inventory-item-sites/dto/request/update-inventory-item.dto';
import type { UpdateInventoryItemLocationDto } from '@commerce/inventory-item-sites/dto/request/update-inventory-item-location.dto';
import type { InventoryItemLedgerResponseDto } from '@commerce/inventory-item-sites/dto/response/inventory-item-ledger-response.dto';
import type { InventoryItemLedgerTableResponseDto } from '@commerce/inventory-item-sites/dto/response/inventory-item-ledger-table-response.dto';
import type { InventoryItemLocationResponseDto } from '@commerce/inventory-item-sites/dto/response/inventory-item-location-response.dto';
import type { InventoryItemLocationTableResponseDto } from '@commerce/inventory-item-sites/dto/response/inventory-item-location-table-response.dto';
import type { InventoryItemLotResponseDto } from '@commerce/inventory-item-sites/dto/response/inventory-item-lot-response.dto';
import type { InventoryItemLotTableResponseDto } from '@commerce/inventory-item-sites/dto/response/inventory-item-lot-table-response.dto';
import type { InventoryItemQuantResponseDto } from '@commerce/inventory-item-sites/dto/response/inventory-item-quant-response.dto';
import type { InventoryItemQuantTableResponseDto } from '@commerce/inventory-item-sites/dto/response/inventory-item-quant-table-response.dto';
import type { SiteInventoryItemResponseDto } from '@commerce/inventory-item-sites/dto/response/inventory-item-response.dto';
import type { InventoryItemSiteResponseDto } from '@commerce/inventory-item-sites/dto/response/inventory-item-site-response.dto';
import type { InventoryItemStockResponseDto } from '@commerce/inventory-item-sites/dto/response/inventory-item-stock-response.dto';
import type { SiteInventoryItemUomConversionResponseDto } from '@commerce/inventory-item-sites/dto/response/inventory-item-uom-conversion-response.dto';
import type { ItemValuationResponseDto } from '@commerce/inventory-item-sites/dto/response/item-valuation-response.dto';
import type { SiteInventoryItemCountsResponseDto } from '@commerce/inventory-item-sites/dto/response/site-inventory-item-counts-response.dto';
import type { SiteItemCandidateTableResponseDto } from '@commerce/inventory-item-sites/dto/response/site-item-candidate-table-response.dto';
import type {
  SiteStockTableResponseDto,
  SiteStockTableRowDto,
} from '@commerce/inventory-item-sites/dto/response/site-stock-table-response.dto';
import type { ValuationDefaultResponseDto } from '@commerce/inventory-item-sites/dto/response/valuation-default-response.dto';
import type { CreateInventoryItemUomConversionDto } from '@commerce/inventory-items/dto/request/create-inventory-item-uom-conversion.dto';
import type { UpdateInventoryItemUomConversionDto } from '@commerce/inventory-items/dto/request/update-inventory-item-uom-conversion.dto';
import type { InventoryItemSupplierResponseDto } from '@commerce/inventory-items/dto/response/inventory-item-supplier-response.dto';
import type { AddSourcingRulesDto } from '@commerce/supplier-items/dto/request/add-sourcing-rules.dto';
import type { DeleteSitePurchasingDataDto } from '@commerce/supplier-items/dto/request/delete-site-purchasing-data.dto';
import type { MoveSourcingRuleDto } from '@commerce/supplier-items/dto/request/move-sourcing-rule.dto';
import type { SetSitePurchasingDataDto } from '@commerce/supplier-items/dto/request/set-site-purchasing-data.dto';
import type { UpdateSourcingRuleDto } from '@commerce/supplier-items/dto/request/update-sourcing-rule.dto';
import type {
  SourcingRuleMoveDefaultsResponseDto,
  SourcingRulesChangePreviewResponseDto,
  SourcingRuleTimelineRowResponseDto,
  SourcingRuleTimelineTableResponseDto,
} from '@commerce/supplier-items/dto/response/sourcing-rule-timeline-response.dto';
import type { SupplierItemPurchasingDataRowResponseDto } from '@commerce/supplier-items/dto/response/supplier-item-purchasing-data-row-response.dto';
import type { SupplierItemPurchasingDataTableResponseDto } from '@commerce/supplier-items/dto/response/supplier-item-purchasing-data-table-response.dto';
import { type NamedPurchasingDataField, withScopeNames } from '@commerce/supplier-items/purchasing-data-scope-names';
import { Injectable, Logger } from '@nestjs/common';
import { conditionValue, type SearchState, type SortCondition } from '@vritti/api-sdk/conditions';
import { type TableFilters, TableStateService } from '@vritti/api-sdk/data-table';
import _ from '@vritti/api-sdk/lodash';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OwnerNameService } from '@/owner-names/owner-name.service';

@Injectable()
export class SiteInventoryItemsGatewayService {
  private readonly logger = new Logger(SiteInventoryItemsGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly ownerNames: OwnerNameService,
  ) {}

  // Creates a new inventory item
  async create(dto: CreateSiteInventoryItemDto): Promise<CreateResponseDto<SiteInventoryItemResponseDto>> {
    this.logger.log(`org.inventoryItems.create — name: ${dto.name}, sku: ${dto.sku}`);
    return this.nats.send('commerce', 'org.inventoryItems.create', { ...dto, createOffering: false });
  }

  // Adds an inventory item to the current site with how it is replenished here
  addToSite(inventoryItemId: string, dto: CreateSiteItemDto): Promise<CreateResponseDto<InventoryItemSiteResponseDto>> {
    this.logger.log(`site.inventoryItems.setup.create — inventoryItemId: ${inventoryItemId}`);
    return this.nats.send('commerce', 'site.inventoryItems.setup.create', { inventoryItemId, ...dto });
  }

  // Adds the picked inventory items to the current site, each with how it is restocked here, bought by the chosen
  // purchasing group, else the organization's default; refused whole, naming each item that cannot be added
  bulkAddToSite(dto: BulkCreateSiteItemsDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.setup.bulkCreate — ${dto.items.length} selected`);
    return this.nats.send('commerce', 'site.inventoryItems.setup.bulkCreate', dto);
  }

  // Creates an item-location config; returns the created entity so the client inserts it into the cached feed.
  async createItemLocation(
    inventoryItemId: string,
    dto: CreateInventoryItemLocationDto,
  ): Promise<CreateResponseDto<InventoryItemLocationResponseDto>> {
    this.logger.log(`inventoryItems.addLocation — inventoryItemId: ${inventoryItemId}`);
    return this.nats.send('commerce', 'site.inventoryItems.addLocation', { inventoryItemId, ...dto });
  }
  // Adds the item's sourcing rules at the current site for the given suppliers
  createSourcingRules(inventoryItemId: string, dto: AddSourcingRulesDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.sourcingRules.create — inventoryItemId: ${inventoryItemId}`);
    return this.nats.send('commerce', 'site.inventoryItems.sourcingRules.create', { inventoryItemId, ...dto });
  }

  // Creates a per-item UOM conversion override
  async createUomConversion(
    inventoryItemId: string,
    dto: CreateInventoryItemUomConversionDto,
  ): Promise<CreateResponseDto<SiteInventoryItemUomConversionResponseDto>> {
    this.logger.log(`org.inventoryItems.uom.create — inventoryItemId: ${inventoryItemId}`);
    return this.nats.send('commerce', 'org.inventoryItems.uom.create', { inventoryItemId, ...dto });
  }

  // Updates an inventory item
  async update(id: string, dto: UpdateSiteInventoryItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.inventoryItems.update — id: ${id}`);
    return this.nats.send('commerce', 'org.inventoryItems.update', { id, ...dto });
  }

  // Sets an inventory item's price control and valuation price at the current site
  setValuation(inventoryItemId: string, dto: SetValuationDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.setup.setValuation — inventoryItemId: ${inventoryItemId}`);
    return this.nats.send('commerce', 'site.inventoryItems.setup.setValuation', { inventoryItemId, ...dto });
  }

  // Changes how the current site replenishes an inventory item
  updateReplenishment(inventoryItemId: string, dto: ReplenishmentDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.setup.update — inventoryItemId: ${inventoryItemId}`);
    return this.nats.send('commerce', 'site.inventoryItems.setup.update', { inventoryItemId, ...dto });
  }

  // Updates an item-location config
  async updateItemLocation(
    id: string,
    dto: UpdateInventoryItemLocationDto,
  ): Promise<SuccessResponseDto & { data: InventoryItemLocationResponseDto }> {
    this.logger.log(`inventoryItems.updateLocation — id: ${id}`);
    return this.nats.send('commerce', 'site.inventoryItems.updateLocation', { id, ...dto });
  }
  // Changes one of the item's sourcing rules at the current site
  updateSourcingRule(inventoryItemId: string, id: string, dto: UpdateSourcingRuleDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.sourcingRules.update — id: ${id}`);
    return this.nats.send('commerce', 'site.inventoryItems.sourcingRules.update', { inventoryItemId, id, ...dto });
  }

  // Moves a supplier in the item's order at the current site over a period
  moveSourcingRule(inventoryItemId: string, dto: MoveSourcingRuleDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.sourcingRules.move — supplierId: ${dto.supplierId}`);
    return this.nats.send('commerce', 'site.inventoryItems.sourcingRules.move', { inventoryItemId, ...dto });
  }

  // Updates a per-item UOM conversion override
  async updateUomConversion(
    conversionId: string,
    dto: UpdateInventoryItemUomConversionDto,
  ): Promise<SuccessResponseDto & { data: SiteInventoryItemUomConversionResponseDto }> {
    this.logger.log(`org.inventoryItems.uom.update — id: ${conversionId}`);
    return this.nats.send('commerce', 'org.inventoryItems.uom.update', { id: conversionId, ...dto });
  }

  // Stops the current site buying an inventory item, with why
  block(inventoryItemId: string, dto: BlockSiteItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.setup.block — inventoryItemId: ${inventoryItemId}`);
    return this.nats.send('commerce', 'site.inventoryItems.setup.block', { inventoryItemId, ...dto });
  }

  // Stops the current site buying the ticked inventory items, with one reason for all
  bulkBlock(dto: BulkBlockSiteItemsDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.setup.bulkBlock — ${dto.inventoryItemIds.length} selected`);
    return this.nats.send('commerce', 'site.inventoryItems.setup.bulkBlock', dto);
  }

  // Lets the current site buy an inventory item again
  unblock(inventoryItemId: string): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.setup.unblock — inventoryItemId: ${inventoryItemId}`);
    return this.nats.send('commerce', 'site.inventoryItems.setup.unblock', { inventoryItemId });
  }

  // Lets the current site buy the ticked inventory items again where it has blocked them
  bulkUnblock(dto: BulkSiteItemsDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.setup.bulkUnblock — ${dto.inventoryItemIds.length} selected`);
    return this.nats.send('commerce', 'site.inventoryItems.setup.bulkUnblock', dto);
  }

  // Sets one purchasing group on the ticked inventory items the current site carries
  // Sets the site's own lead time and minimum order for one of the item's supplier items in a purchasing org serving it
  setPurchasingData(
    inventoryItemId: string,
    supplierItemId: string,
    dto: SetSitePurchasingDataDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.purchasingData.set — supplierItemId: ${supplierItemId}`);
    return this.nats.send('commerce', 'site.inventoryItems.purchasingData.set', {
      ...dto,
      inventoryItemId,
      supplierItemId,
    });
  }

  bulkSetPurchasingGroup(dto: BulkSetSiteItemsPurchasingGroupDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.setup.bulkSetPurchasingGroup — ${dto.inventoryItemIds.length} selected`);
    return this.nats.send('commerce', 'site.inventoryItems.setup.bulkSetPurchasingGroup', dto);
  }

  // Returns a single inventory item
  async findById(id: string): Promise<SiteInventoryItemResponseDto> {
    this.logger.log(`inventoryItems.findById — id: ${id}`);
    return this.nats.send('commerce', 'site.inventoryItems.findById', { id });
  }

  // Every master item with the site's stock levels for it and its stock on hand, split by location
  async findForStockTable(userId: string): Promise<SiteStockTableResponseDto> {
    this.logger.log('site.inventoryItems.stockTable');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-site-inventory-items');

    const { result, count } = await this.nats.send<{ result: SiteStockTableRowDto[]; count: number }>(
      'commerce',
      'site.inventoryItems.stockTable',
      state,
    );

    return { result, count, state, activeViewId };
  }

  // Returns one page of the organization's inventory items the current site does not carry yet, with server-stored table
  // state
  async findCandidatesForTable(userId: string): Promise<SiteItemCandidateTableResponseDto> {
    this.logger.log('site.inventoryItems.candidatesTable');
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      'commerce-site-inventory-items-add',
    );
    const { result, count } = await this.nats.send<Omit<SiteItemCandidateTableResponseDto, 'state' | 'activeViewId'>>(
      'commerce',
      'site.inventoryItems.candidatesTable',
      state,
    );
    return { result, count, state, activeViewId };
  }

  // Returns the item's supplier items with their price, lead time and minimum order at the site in the purchasing org the
  // table's context names, each scope a value comes from named, with server-stored table state
  async findPurchasingDataTable(
    inventoryItemId: string,
    userId: string,
    orgId: string,
  ): Promise<SupplierItemPurchasingDataTableResponseDto> {
    this.logger.log(`site.inventoryItems.purchasingData.table — inventoryItemId: ${inventoryItemId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-site-inventory-item-${inventoryItemId}-purchasing-data`,
    );
    const { result, count } = await this.nats.send<{
      result: Omit<SupplierItemPurchasingDataRowResponseDto, NamedPurchasingDataField>[];
      count: number;
    }>('commerce', 'site.inventoryItems.purchasingData.table', { inventoryItemId, ...state });
    const purchasingOrgId = conditionValue(state.filters.context, 'purchasingOrganization');
    if (result.length === 0 || !purchasingOrgId) return { result: [], count, state, activeViewId };
    const [organizationName, purchasingOrgName, siteNames] = await Promise.all([
      this.ownerNames.requireOrganizationName(orgId),
      this.ownerNames.requirePurchasingOrgName(orgId, purchasingOrgId),
      this.ownerNames.requireSiteNames(orgId, _.uniq(_.map(result, 'siteId'))),
    ]);
    return {
      result: withScopeNames(result, { organizationName, purchasingOrgName, siteNames }),
      count,
      state,
      activeViewId,
    };
  }

  // Returns paginated ledger entries for an inventory item data table
  async findLedgerForTable(inventoryItemId: string, userId: string): Promise<InventoryItemLedgerTableResponseDto> {
    this.logger.log('site.inventoryItems.ledgerTable');
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `inventory-item-${inventoryItemId}-ledger`,
    );

    const { result, count } = await this.nats.send<{ result: InventoryItemLedgerResponseDto[]; count: number }>(
      'commerce',
      'site.inventoryItems.ledgerTable',
      { inventoryItemId, ...state },
    );

    return { result, count, state, activeViewId };
  }

  // Returns paginated quants for an inventory item data table
  async findQuantsForTable(inventoryItemId: string, userId: string): Promise<InventoryItemQuantTableResponseDto> {
    this.logger.log('inventoryItems.quantsTable');
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `inventory-item-${inventoryItemId}-quants`,
    );

    const { result, count } = await this.nats.send<{
      result: InventoryItemQuantResponseDto[];
      count: number;
    }>('commerce', 'site.inventoryItems.quantsTable', { inventoryItemId, ...state });

    return { result, count, state, activeViewId };
  }

  // Returns paginated lots for an inventory item data table
  async findLotsForTable(inventoryItemId: string, userId: string): Promise<InventoryItemLotTableResponseDto> {
    this.logger.log('inventoryItems.lotsTable');
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `inventory-item-${inventoryItemId}-lots`,
    );

    const { result, count } = await this.nats.send<{
      result: InventoryItemLotResponseDto[];
      count: number;
    }>('commerce', 'site.inventoryItems.lotsTable', { inventoryItemId, ...state });

    return { result, count, state, activeViewId };
  }

  // Returns paginated item-location configs for an inventory item
  async findItemLocationsForTable(
    inventoryItemId: string,
    userId: string,
  ): Promise<InventoryItemLocationTableResponseDto> {
    this.logger.log('inventoryItems.locationsTable');
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `inventory-item-${inventoryItemId}-locations`,
    );

    const { result, count } = await this.nats.send<{
      result: InventoryItemLocationResponseDto[];
      count: number;
    }>('commerce', 'site.inventoryItems.locationsTable', { inventoryItemId, ...state });

    return { result, count, state, activeViewId };
  }
  // Returns one page of the item's sourcing timeline at the current site — a row per supplier — with server-stored table
  // state
  async findSourcingRulesTable(inventoryItemId: string, userId: string): Promise<SourcingRuleTimelineTableResponseDto> {
    this.logger.log(`site.inventoryItems.sourcingRules.table — inventoryItemId: ${inventoryItemId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-site-inventory-item-${inventoryItemId}-sourcing-rules`,
    );
    const { result, count } = await this.nats.send<{ result: SourcingRuleTimelineRowResponseDto[]; count: number }>(
      'commerce',
      'site.inventoryItems.sourcingRules.table',
      { inventoryItemId, ...state },
    );
    return { result, count, state, activeViewId };
  }

  // Returns paginated UOM conversion overrides for an inventory item
  async findUomConversionsForTable(inventoryItemId: string, userId: string) {
    this.logger.log(`org.inventoryItems.uom.table — inventoryItemId: ${inventoryItemId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `inventory-item-${inventoryItemId}-uom-overrides`,
    );

    const { result, count } = await this.nats.send<{
      result: SiteInventoryItemUomConversionResponseDto[];
      count: number;
    }>('commerce', 'org.inventoryItems.uom.table', { inventoryItemId, ...state });

    return { result, count, state, activeViewId };
  }

  // Keyset/cursor Relay connection for the mobile infinite feed (GraphQL-only — no REST route).
  async findForFeed(query: {
    filters: TableFilters;
    search?: SearchState | null;
    sort?: SortCondition[];
    limit?: number;
    cursor?: string;
  }): Promise<{
    edges: { cursor: string; node: SiteInventoryItemResponseDto }[];
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
  }> {
    this.logger.log('org.inventoryItems.feed');
    return this.nats.send('commerce', 'org.inventoryItems.feed', query);
  }

  // Counts the rows each tab of the item's detail page lists at the current site
  findCounts(id: string): Promise<SiteInventoryItemCountsResponseDto> {
    this.logger.log(`site.inventoryItems.findCounts — id: ${id}`);
    return this.nats.send('commerce', 'site.inventoryItems.findCounts', { id });
  }

  // Returns how the current site carries an inventory item, or null while it does not
  findSiteItem(inventoryItemId: string): Promise<InventoryItemSiteResponseDto | null> {
    this.logger.log(`site.inventoryItems.setup.find — inventoryItemId: ${inventoryItemId}`);
    return this.nats.send('commerce', 'site.inventoryItems.setup.find', { inventoryItemId });
  }

  // Returns an inventory item's price control and valuation price at the current site
  findValuation(inventoryItemId: string): Promise<ItemValuationResponseDto> {
    this.logger.log(`site.inventoryItems.setup.findValuation — inventoryItemId: ${inventoryItemId}`);
    return this.nats.send('commerce', 'site.inventoryItems.setup.findValuation', { inventoryItemId });
  }

  // Returns the price control an item added to the current site starts with
  findValuationDefault(): Promise<ValuationDefaultResponseDto> {
    this.logger.log('site.inventoryItems.setup.findValuationDefault');
    return this.nats.send('commerce', 'site.inventoryItems.setup.findValuationDefault', {});
  }

  // What adding the item's sourcing rules at the current site would do, without adding them
  findSourcingRulesAddPreview(
    inventoryItemId: string,
    dto: AddSourcingRulesDto,
  ): Promise<SourcingRulesChangePreviewResponseDto> {
    this.logger.log(`site.inventoryItems.sourcingRules.addPreview — inventoryItemId: ${inventoryItemId}`);
    return this.nats.send('commerce', 'site.inventoryItems.sourcingRules.addPreview', { inventoryItemId, ...dto });
  }

  // What changing one sourcing rule would do, without changing it
  findSourcingRuleUpdatePreview(
    inventoryItemId: string,
    id: string,
    dto: UpdateSourcingRuleDto,
  ): Promise<SourcingRulesChangePreviewResponseDto> {
    this.logger.log(`site.inventoryItems.sourcingRules.updatePreview — id: ${id}`);
    return this.nats.send('commerce', 'site.inventoryItems.sourcingRules.updatePreview', {
      inventoryItemId,
      id,
      ...dto,
    });
  }

  // What moving a supplier in the item's order would do, without moving it
  findSourcingRuleMovePreview(
    inventoryItemId: string,
    dto: MoveSourcingRuleDto,
  ): Promise<SourcingRulesChangePreviewResponseDto> {
    this.logger.log(`site.inventoryItems.sourcingRules.movePreview — supplierId: ${dto.supplierId}`);
    return this.nats.send('commerce', 'site.inventoryItems.sourcingRules.movePreview', { inventoryItemId, ...dto });
  }

  // Where a move from a day ends by default: the day before the item's order next changes
  findSourcingRuleMoveDefaults(inventoryItemId: string, on: string): Promise<SourcingRuleMoveDefaultsResponseDto> {
    this.logger.log(`site.inventoryItems.sourcingRules.moveDefaults — inventoryItemId: ${inventoryItemId}`);
    return this.nats.send('commerce', 'site.inventoryItems.sourcingRules.moveDefaults', { inventoryItemId, on });
  }

  // Keyset Relay connection of an item's supplier links for the mobile infinite feed (mirrors findStockLevelsForFeed).
  async findSuppliersForFeed(query: {
    inventoryItemId: string;
    first?: number;
    after?: string;
    purchasingOrganizationId?: string;
  }): Promise<{
    edges: { cursor: string; node: InventoryItemSupplierResponseDto }[];
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
  }> {
    this.logger.log(`inventoryItems.suppliersFeed — inventoryItemId: ${query.inventoryItemId}`);
    return this.nats.send<{
      edges: { cursor: string; node: InventoryItemSupplierResponseDto }[];
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
    }>('commerce', 'site.inventoryItems.suppliersFeed', {
      inventoryItemId: query.inventoryItemId,
      limit: query.first ?? 20,
      cursor: query.after,
      purchasingOrganizationId: query.purchasingOrganizationId,
    });
  }

  // Keyset Relay connection of an item's ledger entries for the mobile infinite feed (mirrors findStockLevelsForFeed).
  async findLedgerForFeed(query: { inventoryItemId: string; first?: number; after?: string }): Promise<{
    edges: { cursor: string; node: InventoryItemLedgerResponseDto }[];
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
  }> {
    this.logger.log(`inventoryItems.ledgerFeed — inventoryItemId: ${query.inventoryItemId}`);
    return this.nats.send<{
      edges: { cursor: string; node: InventoryItemLedgerResponseDto }[];
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
    }>('commerce', 'site.inventoryItems.ledgerFeed', {
      inventoryItemId: query.inventoryItemId,
      limit: query.first ?? 20,
      cursor: query.after,
    });
  }

  // Returns location-wise stock aggregates for an inventory item, sourced from inventory_item_quants.
  async findStocks(inventoryItemId: string): Promise<InventoryItemStockResponseDto[]> {
    this.logger.log(`inventoryItems.stocks — inventoryItemId: ${inventoryItemId}`);
    return this.nats.send('commerce', 'site.inventoryItems.stocks', { inventoryItemId });
  }

  // Keyset Relay connection of per-location stock levels for the mobile infinite feed (a single item can be stocked in
  // >100 locations).
  async findStockLevelsForFeed(query: { inventoryItemId: string; first?: number; after?: string }): Promise<{
    edges: { cursor: string; node: InventoryItemStockResponseDto & { id: string } }[];
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
  }> {
    this.logger.log(`inventoryItems.stocksFeed — inventoryItemId: ${query.inventoryItemId}`);
    return this.nats.send<{
      edges: { cursor: string; node: InventoryItemStockResponseDto & { id: string } }[];
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
    }>('commerce', 'site.inventoryItems.stocksFeed', {
      inventoryItemId: query.inventoryItemId,
      limit: query.first ?? 20,
      cursor: query.after,
    });
  }

  // Keyset Relay connection of an item's quants for the mobile infinite feed (mirrors findStockLevelsForFeed).
  async findQuantsForFeed(query: { inventoryItemId: string; first?: number; after?: string }): Promise<{
    edges: { cursor: string; node: InventoryItemQuantResponseDto }[];
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
  }> {
    this.logger.log(`inventoryItems.quantsFeed — inventoryItemId: ${query.inventoryItemId}`);
    return this.nats.send<{
      edges: { cursor: string; node: InventoryItemQuantResponseDto }[];
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
    }>('commerce', 'site.inventoryItems.quantsFeed', {
      inventoryItemId: query.inventoryItemId,
      limit: query.first ?? 20,
      cursor: query.after,
    });
  }

  // Keyset Relay connection of an item's location configs for the mobile infinite feed (mirrors
  // findStockLevelsForFeed).
  async findItemLocationsForFeed(query: { inventoryItemId: string; first?: number; after?: string }): Promise<{
    edges: { cursor: string; node: InventoryItemLocationResponseDto }[];
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
  }> {
    this.logger.log(`inventoryItems.locationsFeed — inventoryItemId: ${query.inventoryItemId}`);
    return this.nats.send<{
      edges: { cursor: string; node: InventoryItemLocationResponseDto }[];
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
    }>('commerce', 'site.inventoryItems.locationsFeed', {
      inventoryItemId: query.inventoryItemId,
      limit: query.first ?? 20,
      cursor: query.after,
    });
  }

  // Lean list of an item's UOM conversion overrides for the mobile detail tab — skips the web DataTableState machinery
  // (no per-user saved views).
  async findUomConversions(inventoryItemId: string): Promise<SiteInventoryItemUomConversionResponseDto[]> {
    this.logger.log(`org.inventoryItems.uom.table (list) — inventoryItemId: ${inventoryItemId}`);
    const { result } = await this.nats.send<{ result: SiteInventoryItemUomConversionResponseDto[]; count: number }>(
      'commerce',
      'org.inventoryItems.uom.table',
      { inventoryItemId, filters: [], search: null, sort: [], pagination: { limit: 100, offset: 0 } },
    );
    return result;
  }

  // Deletes an inventory item
  async delete(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.inventoryItems.delete — id: ${id}`);
    return this.nats.send('commerce', 'org.inventoryItems.delete', { id });
  }

  // Removes an inventory item from the current site
  removeFromSite(inventoryItemId: string): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.setup.delete — inventoryItemId: ${inventoryItemId}`);
    return this.nats.send('commerce', 'site.inventoryItems.setup.delete', { inventoryItemId });
  }

  // Removes the selected inventory items from the current site — one call, so a refusal leaves every item in place
  bulkRemoveFromSite(dto: BulkSiteItemsDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.setup.bulkDelete — ${dto.inventoryItemIds.length} selected`);
    return this.nats.send('commerce', 'site.inventoryItems.setup.bulkDelete', {
      inventoryItemIds: dto.inventoryItemIds,
    });
  }

  // Deletes an item-location config
  async deleteItemLocation(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`inventoryItems.removeLocation — id: ${id}`);
    return this.nats.send('commerce', 'site.inventoryItems.removeLocation', { id });
  }
  // Removes one of the item's sourcing rules at the current site
  deleteSourcingRule(inventoryItemId: string, id: string): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.sourcingRules.delete — id: ${id}`);
    return this.nats.send('commerce', 'site.inventoryItems.sourcingRules.delete', { inventoryItemId, id });
  }

  // Deletes a per-item UOM conversion override
  async deleteUomConversion(conversionId: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.inventoryItems.uom.delete — id: ${conversionId}`);
    return this.nats.send('commerce', 'org.inventoryItems.uom.delete', { id: conversionId });
  }

  // Removes the site's own lead time and minimum order for one of the item's supplier items in a purchasing org
  deletePurchasingData(
    inventoryItemId: string,
    supplierItemId: string,
    dto: DeleteSitePurchasingDataDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.purchasingData.delete — supplierItemId: ${supplierItemId}`);
    return this.nats.send('commerce', 'site.inventoryItems.purchasingData.delete', {
      ...dto,
      inventoryItemId,
      supplierItemId,
    });
  }
}
