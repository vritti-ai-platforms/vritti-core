import { BlockSiteItemDto } from '@commerce/inventory-item-sites/dto/request/block-site-item.dto';
import { BulkBlockSiteItemsDto } from '@commerce/inventory-item-sites/dto/request/bulk-block-site-items.dto';
import { BulkCreateSiteItemsDto } from '@commerce/inventory-item-sites/dto/request/bulk-create-site-items.dto';
import { BulkSetSiteItemsPurchasingGroupDto } from '@commerce/inventory-item-sites/dto/request/bulk-set-site-items-purchasing-group.dto';
import { BulkSiteItemsDto } from '@commerce/inventory-item-sites/dto/request/bulk-site-items.dto';
import { CreateInventoryItemLocationDto } from '@commerce/inventory-item-sites/dto/request/create-inventory-item-location.dto';
import {
  CREATE_SITE_ITEM_DTOS,
  type CreateSiteItemDto,
} from '@commerce/inventory-item-sites/dto/request/create-site-item.dto';
import {
  REPLENISHMENT_DTOS,
  type ReplenishmentDto,
} from '@commerce/inventory-item-sites/dto/request/replenishment.dto';
import { SetValuationDto } from '@commerce/inventory-item-sites/dto/request/set-valuation.dto';
import { UpdateInventoryItemLocationDto } from '@commerce/inventory-item-sites/dto/request/update-inventory-item-location.dto';
import type { InventoryItemLedgerTableResponseDto } from '@commerce/inventory-item-sites/dto/response/inventory-item-ledger-table-response.dto';
import type { InventoryItemLocationResponseDto } from '@commerce/inventory-item-sites/dto/response/inventory-item-location-response.dto';
import type { InventoryItemLocationTableResponseDto } from '@commerce/inventory-item-sites/dto/response/inventory-item-location-table-response.dto';
import type { InventoryItemLotTableResponseDto } from '@commerce/inventory-item-sites/dto/response/inventory-item-lot-table-response.dto';
import type { InventoryItemQuantTableResponseDto } from '@commerce/inventory-item-sites/dto/response/inventory-item-quant-table-response.dto';
import type { SiteInventoryItemResponseDto } from '@commerce/inventory-item-sites/dto/response/inventory-item-response.dto';
import type { InventoryItemSiteResponseDto } from '@commerce/inventory-item-sites/dto/response/inventory-item-site-response.dto';
import type { InventoryItemStockResponseDto } from '@commerce/inventory-item-sites/dto/response/inventory-item-stock-response.dto';
import type { ItemValuationResponseDto } from '@commerce/inventory-item-sites/dto/response/item-valuation-response.dto';
import type { SiteInventoryItemCountsResponseDto } from '@commerce/inventory-item-sites/dto/response/site-inventory-item-counts-response.dto';
import type { SiteItemCandidateTableResponseDto } from '@commerce/inventory-item-sites/dto/response/site-item-candidate-table-response.dto';
import type { SiteStockTableResponseDto } from '@commerce/inventory-item-sites/dto/response/site-stock-table-response.dto';
import type { ValuationDefaultResponseDto } from '@commerce/inventory-item-sites/dto/response/valuation-default-response.dto';
import { AddSourcingRulesDto } from '@commerce/supplier-items/dto/request/add-sourcing-rules.dto';
import { DeleteSitePurchasingDataDto } from '@commerce/supplier-items/dto/request/delete-site-purchasing-data.dto';
import { MoveSourcingRuleDto } from '@commerce/supplier-items/dto/request/move-sourcing-rule.dto';
import { SetSitePurchasingDataDto } from '@commerce/supplier-items/dto/request/set-site-purchasing-data.dto';
import { SourcingRuleMoveDefaultsQueryDto } from '@commerce/supplier-items/dto/request/sourcing-rule-move-defaults-query.dto';
import { UpdateSourcingRuleDto } from '@commerce/supplier-items/dto/request/update-sourcing-rule.dto';
import type {
  SourcingRuleMoveDefaultsResponseDto,
  SourcingRulesChangePreviewResponseDto,
  SourcingRuleTimelineTableResponseDto,
} from '@commerce/supplier-items/dto/response/sourcing-rule-timeline-response.dto';
import type { SupplierItemPurchasingDataTableResponseDto } from '@commerce/supplier-items/dto/response/supplier-item-purchasing-data-table-response.dto';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import { DiscriminatedBody } from '@vritti/api-sdk/decorators';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { SITE_INVENTORY_ITEMS } from '@vritti/commerce-permissions/inventory-items';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId } from '@/security/decorators';
import {
  ApiAddToSite,
  ApiBulkAddToSite,
  ApiBulkBlock,
  ApiBulkRemoveFromSite,
  ApiBulkSetPurchasingGroup,
  ApiBulkUnblock,
  ApiCreateSourcingRules,
  ApiDeleteSitePurchasingData,
  ApiDeleteSourcingRule,
  ApiFindInventoryItemCounts,
  ApiFindSourcingRuleMoveDefaults,
  ApiFindSourcingRulesTable,
  ApiFindValuation,
  ApiFindValuationDefault,
  ApiGetCandidatesTable,
  ApiGetLedgerTable,
  ApiGetLotsTable,
  ApiGetPurchasingDataTable,
  ApiGetQuantsTable,
  ApiMoveSourcingRule,
  ApiPreviewSourcingRuleMove,
  ApiPreviewSourcingRules,
  ApiPreviewSourcingRuleUpdate,
  ApiSetSitePurchasingData,
  ApiSetValuation,
  ApiUpdateReplenishment,
  ApiUpdateSourcingRule,
} from './docs/inventory-items-gateway.docs';
import { SiteInventoryItemsGatewayService } from './services/inventory-items-gateway.service';

@ApiTags('Commerce - Inventory Items')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(SITE_INVENTORY_ITEMS.featureCode)
@Controller('site/inventory-items')
export class SiteInventoryItemsGatewayController {
  private readonly logger = new Logger(SiteInventoryItemsGatewayController.name);

  constructor(private readonly service: SiteInventoryItemsGatewayService) {}

  // Adds an inventory item to the current site with how it is replenished here
  @Post(':id/setup')
  @RequirePermission(SITE_INVENTORY_ITEMS.setup.add)
  @HttpCode(HttpStatus.CREATED)
  @ApiAddToSite()
  addToSite(
    @Param('id', new ParseUUIDPipe()) id: string,
    @DiscriminatedBody('replenishment', CREATE_SITE_ITEM_DTOS) dto: CreateSiteItemDto,
  ): Promise<CreateResponseDto<InventoryItemSiteResponseDto>> {
    this.logger.log(`POST /commerce-api/site/inventory-items/${id}/setup`);
    return this.service.addToSite(id, dto);
  }

  // Adds the picked inventory items to the current site, each with how it is restocked here, bought by the chosen
  // purchasing group, else the organization's default; refused whole, naming each item that cannot be added
  @Post('setup/bulk')
  @RequirePermission(SITE_INVENTORY_ITEMS.setup.add)
  @HttpCode(HttpStatus.CREATED)
  @ApiBulkAddToSite()
  bulkAddToSite(@Body() dto: BulkCreateSiteItemsDto): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/site/inventory-items/setup/bulk — ${dto.items.length} selected`);
    return this.service.bulkAddToSite(dto);
  }

  // Creates an item-location config for an inventory item
  @Post(':id/locations')
  @RequirePermission(SITE_INVENTORY_ITEMS.locations.add)
  @HttpCode(HttpStatus.CREATED)
  createLocation(
    @Param('id') id: string,
    @Body() dto: CreateInventoryItemLocationDto,
  ): Promise<CreateResponseDto<InventoryItemLocationResponseDto>> {
    this.logger.log(`POST /commerce-api/site/inventory-items/${id}/locations`);
    return this.service.createItemLocation(id, dto);
  }
  // Adds the item's sourcing rules at the current site for the given suppliers
  @Post(':id/sourcing-rules')
  @RequirePermission(SITE_INVENTORY_ITEMS.sourcingRules.add)
  @ApiCreateSourcingRules()
  createSourcingRules(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: AddSourcingRulesDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/site/inventory-items/${id}/sourcing-rules`);
    return this.service.createSourcingRules(id, dto);
  }

  // Sets an inventory item's price control and valuation price at the current site
  @Patch(':id/setup/valuation')
  @RequirePermission(SITE_INVENTORY_ITEMS.setup.edit)
  @ApiSetValuation()
  setValuation(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SetValuationDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/site/inventory-items/${id}/setup/valuation`);
    return this.service.setValuation(id, dto);
  }

  // Changes how the current site replenishes an inventory item
  @Patch(':id/setup')
  @RequirePermission(SITE_INVENTORY_ITEMS.setup.edit)
  @ApiUpdateReplenishment()
  updateReplenishment(
    @Param('id', new ParseUUIDPipe()) id: string,
    @DiscriminatedBody('replenishment', REPLENISHMENT_DTOS) dto: ReplenishmentDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/site/inventory-items/${id}/setup`);
    return this.service.updateReplenishment(id, dto);
  }

  // Updates an item-location config
  @Patch(':id/locations/:locationConfigId')
  @RequirePermission(SITE_INVENTORY_ITEMS.locations.edit)
  updateLocation(
    @Param('id') id: string,
    @Param('locationConfigId') locationConfigId: string,
    @Body() dto: UpdateInventoryItemLocationDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/site/inventory-items/${id}/locations/${locationConfigId}`);
    return this.service.updateItemLocation(locationConfigId, dto);
  }
  // Changes one of the item's sourcing rules at the current site
  @Patch(':id/sourcing-rules/:ruleId')
  @RequirePermission(SITE_INVENTORY_ITEMS.sourcingRules.edit)
  @ApiUpdateSourcingRule()
  updateSourcingRule(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('ruleId', new ParseUUIDPipe()) ruleId: string,
    @Body() dto: UpdateSourcingRuleDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/site/inventory-items/${id}/sourcing-rules/${ruleId}`);
    return this.service.updateSourcingRule(id, ruleId, dto);
  }

  // Moves a supplier right before or right after another in the item's order at the current site, over a period
  @Post(':id/sourcing-rules/move')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(SITE_INVENTORY_ITEMS.sourcingRules.edit)
  @ApiMoveSourcingRule()
  moveSourcingRule(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: MoveSourcingRuleDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/site/inventory-items/${id}/sourcing-rules/move`);
    return this.service.moveSourcingRule(id, dto);
  }

  // Stops the current site buying an inventory item, with why
  @Post(':id/setup/block')
  @RequirePermission(SITE_INVENTORY_ITEMS.setup.block)
  @HttpCode(HttpStatus.OK)
  block(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: BlockSiteItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/site/inventory-items/${id}/setup/block`);
    return this.service.block(id, dto);
  }

  // Stops the current site buying the ticked inventory items, with one reason for all
  @Post('setup/bulk/block')
  @RequirePermission(SITE_INVENTORY_ITEMS.setup.block)
  @HttpCode(HttpStatus.OK)
  @ApiBulkBlock()
  bulkBlock(@Body() dto: BulkBlockSiteItemsDto): Promise<SuccessResponseDto> {
    this.logger.log(
      `POST /commerce-api/site/inventory-items/setup/bulk/block — ${dto.inventoryItemIds.length} selected`,
    );
    return this.service.bulkBlock(dto);
  }

  // Lets the current site buy an inventory item again
  @Post(':id/setup/unblock')
  @RequirePermission(SITE_INVENTORY_ITEMS.setup.block)
  @HttpCode(HttpStatus.OK)
  unblock(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/site/inventory-items/${id}/setup/unblock`);
    return this.service.unblock(id);
  }

  // Lets the current site buy the ticked inventory items again where it has blocked them
  @Post('setup/bulk/unblock')
  @RequirePermission(SITE_INVENTORY_ITEMS.setup.block)
  @HttpCode(HttpStatus.OK)
  @ApiBulkUnblock()
  bulkUnblock(@Body() dto: BulkSiteItemsDto): Promise<SuccessResponseDto> {
    this.logger.log(
      `POST /commerce-api/site/inventory-items/setup/bulk/unblock — ${dto.inventoryItemIds.length} selected`,
    );
    return this.service.bulkUnblock(dto);
  }

  // Sets one purchasing group on the ticked inventory items the current site carries
  @Put('setup/bulk/purchasing-group')
  @RequirePermission(SITE_INVENTORY_ITEMS.setup.purchasingGroup)
  @ApiBulkSetPurchasingGroup()
  bulkSetPurchasingGroup(@Body() dto: BulkSetSiteItemsPurchasingGroupDto): Promise<SuccessResponseDto> {
    this.logger.log(
      `PUT /commerce-api/site/inventory-items/setup/bulk/purchasing-group — ${dto.inventoryItemIds.length} selected`,
    );
    return this.service.bulkSetPurchasingGroup(dto);
  }

  // Sets the site's own lead time and minimum order for one of the item's supplier items in a purchasing org serving it
  @Put(':id/purchasing-data/:supplierItemId')
  @RequirePermission(SITE_INVENTORY_ITEMS.purchasingData.edit)
  @ApiSetSitePurchasingData()
  setPurchasingData(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('supplierItemId', new ParseUUIDPipe()) supplierItemId: string,
    @Body() dto: SetSitePurchasingDataDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PUT /commerce-api/site/inventory-items/${id}/purchasing-data/${supplierItemId}`);
    return this.service.setPurchasingData(id, supplierItemId, dto);
  }

  // Returns a single inventory item
  @Get(':id')
  @RequirePermission(SITE_INVENTORY_ITEMS.view)
  findById(@Param('id') id: string): Promise<SiteInventoryItemResponseDto> {
    this.logger.log(`GET /commerce-api/site/inventory-items/${id}`);
    return this.service.findById(id);
  }

  // Every master item with how the site carries it and its stock on hand, split by location
  @Get('stock-table')
  @RequirePermission(SITE_INVENTORY_ITEMS.view)
  getStockTable(@UserId() userId: string): Promise<SiteStockTableResponseDto> {
    this.logger.log('GET /commerce-api/site/inventory-items/stock-table');
    return this.service.findForStockTable(userId);
  }

  // Returns one page of the organization's inventory items the current site does not carry yet, to add from
  @Get('candidates/table')
  @RequirePermission(SITE_INVENTORY_ITEMS.view)
  @ApiGetCandidatesTable()
  getCandidatesTable(@UserId() userId: string): Promise<SiteItemCandidateTableResponseDto> {
    this.logger.log('GET /commerce-api/site/inventory-items/candidates/table');
    return this.service.findCandidatesForTable(userId);
  }

  // Returns the item's supplier items with their price, lead time and minimum order at the site in the purchasing org the
  // table's context names
  @Get(':id/purchasing-data/table')
  @RequirePermission(SITE_INVENTORY_ITEMS.purchasingData.view)
  @ApiGetPurchasingDataTable()
  getPurchasingDataTable(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
    @OrgId() orgId: string,
  ): Promise<SupplierItemPurchasingDataTableResponseDto> {
    this.logger.log(`GET /commerce-api/site/inventory-items/${id}/purchasing-data/table`);
    return this.service.findPurchasingDataTable(id, userId, orgId);
  }

  // Returns paginated ledger entries for an inventory item data table
  @Get(':id/ledger/table')
  @RequirePermission(SITE_INVENTORY_ITEMS.view)
  @ApiGetLedgerTable()
  getLedgerTable(@Param('id') id: string, @UserId() userId: string): Promise<InventoryItemLedgerTableResponseDto> {
    this.logger.log(`GET /commerce-api/site/inventory-items/${id}/ledger/table`);
    return this.service.findLedgerForTable(id, userId);
  }

  // Returns paginated quants for an inventory item data table
  @Get(':id/quants/table')
  @RequirePermission(SITE_INVENTORY_ITEMS.view)
  @ApiGetQuantsTable()
  getQuantsTable(@Param('id') id: string, @UserId() userId: string): Promise<InventoryItemQuantTableResponseDto> {
    this.logger.log(`GET /commerce-api/site/inventory-items/${id}/quants/table`);
    return this.service.findQuantsForTable(id, userId);
  }

  // Returns paginated lots for an inventory item data table
  @Get(':id/lots/table')
  @RequirePermission(SITE_INVENTORY_ITEMS.view)
  @ApiGetLotsTable()
  getLotsTable(@Param('id') id: string, @UserId() userId: string): Promise<InventoryItemLotTableResponseDto> {
    this.logger.log(`GET /commerce-api/site/inventory-items/${id}/lots/table`);
    return this.service.findLotsForTable(id, userId);
  }

  // Returns paginated item-location configs for an inventory item
  @Get(':id/locations/table')
  @RequirePermission(SITE_INVENTORY_ITEMS.locations.view)
  getLocationsTable(@Param('id') id: string, @UserId() userId: string): Promise<InventoryItemLocationTableResponseDto> {
    this.logger.log(`GET /commerce-api/site/inventory-items/${id}/locations/table`);
    return this.service.findItemLocationsForTable(id, userId);
  }
  // Returns one page of the item's sourcing timeline at the current site, a row per supplier
  @Get(':id/sourcing-rules/table')
  @RequirePermission(SITE_INVENTORY_ITEMS.sourcingRules.view)
  @ApiFindSourcingRulesTable()
  findSourcingRulesTable(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
  ): Promise<SourcingRuleTimelineTableResponseDto> {
    this.logger.log(`GET /commerce-api/site/inventory-items/${id}/sourcing-rules/table`);
    return this.service.findSourcingRulesTable(id, userId);
  }

  // Counts the rows each tab of the item's detail page lists at the current site
  @Get(':id/counts')
  @RequirePermission(SITE_INVENTORY_ITEMS.view)
  @ApiFindInventoryItemCounts()
  findCounts(@Param('id', new ParseUUIDPipe()) id: string): Promise<SiteInventoryItemCountsResponseDto> {
    this.logger.log(`GET /commerce-api/site/inventory-items/${id}/counts`);
    return this.service.findCounts(id);
  }

  // Returns how the current site carries an inventory item, or null while it does not
  @Get(':id/setup')
  @RequirePermission(SITE_INVENTORY_ITEMS.setup.view)
  findSiteItem(@Param('id', new ParseUUIDPipe()) id: string): Promise<InventoryItemSiteResponseDto | null> {
    this.logger.log(`GET /commerce-api/site/inventory-items/${id}/setup`);
    return this.service.findSiteItem(id);
  }

  // Returns an inventory item's price control and valuation price at the current site
  @Get(':id/setup/valuation')
  @RequirePermission(SITE_INVENTORY_ITEMS.setup.view)
  @ApiFindValuation()
  findValuation(@Param('id', new ParseUUIDPipe()) id: string): Promise<ItemValuationResponseDto> {
    this.logger.log(`GET /commerce-api/site/inventory-items/${id}/setup/valuation`);
    return this.service.findValuation(id);
  }

  // Returns the price control an inventory item added to the current site starts with
  @Get('setup/valuation-default')
  @RequirePermission(SITE_INVENTORY_ITEMS.setup.view)
  @ApiFindValuationDefault()
  findValuationDefault(): Promise<ValuationDefaultResponseDto> {
    this.logger.log('GET /commerce-api/site/inventory-items/setup/valuation-default');
    return this.service.findValuationDefault();
  }

  // Returns location-wise stock aggregates for an inventory item (sourced from inventory_item_quants)
  @Get(':id/stocks')
  @RequirePermission(SITE_INVENTORY_ITEMS.view)
  getStocks(@Param('id') id: string): Promise<InventoryItemStockResponseDto[]> {
    this.logger.log(`GET /commerce-api/site/inventory-items/${id}/stocks`);
    return this.service.findStocks(id);
  }
  // What adding the item's sourcing rules at the current site would do, without adding them
  @Post(':id/sourcing-rules/preview')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(SITE_INVENTORY_ITEMS.sourcingRules.add)
  @ApiPreviewSourcingRules()
  findSourcingRulesAddPreview(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: AddSourcingRulesDto,
  ): Promise<SourcingRulesChangePreviewResponseDto> {
    this.logger.log(`POST /commerce-api/site/inventory-items/${id}/sourcing-rules/preview`);
    return this.service.findSourcingRulesAddPreview(id, dto);
  }

  // What changing one sourcing rule would do, without changing it
  @Post(':id/sourcing-rules/:ruleId/preview')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(SITE_INVENTORY_ITEMS.sourcingRules.edit)
  @ApiPreviewSourcingRuleUpdate()
  findSourcingRuleUpdatePreview(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('ruleId', new ParseUUIDPipe()) ruleId: string,
    @Body() dto: UpdateSourcingRuleDto,
  ): Promise<SourcingRulesChangePreviewResponseDto> {
    this.logger.log(`POST /commerce-api/site/inventory-items/${id}/sourcing-rules/${ruleId}/preview`);
    return this.service.findSourcingRuleUpdatePreview(id, ruleId, dto);
  }

  // What moving a supplier in the item's order would do, without moving it
  @Post(':id/sourcing-rules/move/preview')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(SITE_INVENTORY_ITEMS.sourcingRules.edit)
  @ApiPreviewSourcingRuleMove()
  findSourcingRuleMovePreview(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: MoveSourcingRuleDto,
  ): Promise<SourcingRulesChangePreviewResponseDto> {
    this.logger.log(`POST /commerce-api/site/inventory-items/${id}/sourcing-rules/move/preview`);
    return this.service.findSourcingRuleMovePreview(id, dto);
  }

  // Where a move from a day ends by default: the day before the item's order next changes
  @Get(':id/sourcing-rules/move-defaults')
  @RequirePermission(SITE_INVENTORY_ITEMS.sourcingRules.edit)
  @ApiFindSourcingRuleMoveDefaults()
  findSourcingRuleMoveDefaults(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: SourcingRuleMoveDefaultsQueryDto,
  ): Promise<SourcingRuleMoveDefaultsResponseDto> {
    this.logger.log(`GET /commerce-api/site/inventory-items/${id}/sourcing-rules/move-defaults`);
    return this.service.findSourcingRuleMoveDefaults(id, query.on);
  }

  // Removes an inventory item from the current site; refused while the site holds it or has it on an open purchase or
  // purchase order
  @Delete(':id/setup')
  @RequirePermission(SITE_INVENTORY_ITEMS.setup.delete)
  removeFromSite(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/site/inventory-items/${id}/setup`);
    return this.service.removeFromSite(id);
  }

  // Removes the selected inventory items from the current site — one call, so a refusal leaves every item in place
  @Delete('setup/bulk')
  @RequirePermission(SITE_INVENTORY_ITEMS.setup.delete)
  @ApiBulkRemoveFromSite()
  bulkRemoveFromSite(@Body() dto: BulkSiteItemsDto): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/site/inventory-items/setup/bulk — ${dto.inventoryItemIds.length} selected`);
    return this.service.bulkRemoveFromSite(dto);
  }

  // Deletes an item-location config
  @Delete(':id/locations/:locationConfigId')
  @RequirePermission(SITE_INVENTORY_ITEMS.locations.delete)
  deleteLocation(
    @Param('id') id: string,
    @Param('locationConfigId') locationConfigId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/site/inventory-items/${id}/locations/${locationConfigId}`);
    return this.service.deleteItemLocation(locationConfigId);
  }

  // Removes one of the item's sourcing rules at the current site
  @Delete(':id/sourcing-rules/:ruleId')
  @RequirePermission(SITE_INVENTORY_ITEMS.sourcingRules.delete)
  @ApiDeleteSourcingRule()
  deleteSourcingRule(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('ruleId', new ParseUUIDPipe()) ruleId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/site/inventory-items/${id}/sourcing-rules/${ruleId}`);
    return this.service.deleteSourcingRule(id, ruleId);
  }

  // Removes the site's own lead time and minimum order for one of the item's supplier items in a purchasing org
  @Delete(':id/purchasing-data/:supplierItemId')
  @RequirePermission(SITE_INVENTORY_ITEMS.purchasingData.edit)
  @ApiDeleteSitePurchasingData()
  deletePurchasingData(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('supplierItemId', new ParseUUIDPipe()) supplierItemId: string,
    @Body() dto: DeleteSitePurchasingDataDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/site/inventory-items/${id}/purchasing-data/${supplierItemId}`);
    return this.service.deletePurchasingData(id, supplierItemId, dto);
  }
}
