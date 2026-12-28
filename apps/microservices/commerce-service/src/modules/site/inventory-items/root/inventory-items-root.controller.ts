import type { InventoryItemSiteDto } from '@domain/inventory-item-sites/dto/entity/inventory-item-site.dto';
import type { ItemValuationDto } from '@domain/inventory-item-sites/dto/entity/item-valuation.dto';
import type { ValuationDefaultDto } from '@domain/inventory-item-sites/dto/entity/valuation-default.dto';
import { BlockSiteItemDto } from '@domain/inventory-item-sites/dto/request/block-site-item.dto';
import { BulkBlockSiteItemsDto } from '@domain/inventory-item-sites/dto/request/bulk-block-site-items.dto';
import { BulkCreateSiteItemsDto } from '@domain/inventory-item-sites/dto/request/bulk-create-site-items.dto';
import { BulkSetSiteItemsPurchasingGroupDto } from '@domain/inventory-item-sites/dto/request/bulk-set-site-items-purchasing-group.dto';
import { BulkSiteItemsDto } from '@domain/inventory-item-sites/dto/request/bulk-site-items.dto';
import {
  CREATE_SITE_ITEM_DTOS,
  type CreateSiteItemDto,
} from '@domain/inventory-item-sites/dto/request/create-site-item.dto';
import { REPLENISHMENT_DTOS, type ReplenishmentDto } from '@domain/inventory-item-sites/dto/request/replenishment.dto';
import { SetValuationDto } from '@domain/inventory-item-sites/dto/request/set-valuation.dto';
import { SiteItemRefDto } from '@domain/inventory-item-sites/dto/request/site-item-ref.dto';
import { ItemValuationDomainService } from '@domain/inventory-item-sites/services/item-valuation.service';
import type { InventoryItemDetailDto } from '@domain/inventory-items/dto/entity/inventory-item-detail.dto';
import type { SiteInventoryItemCountsDto } from '@domain/inventory-items/dto/entity/site-inventory-item-counts.dto';
import type { SiteItemCandidateRowDto } from '@domain/inventory-items/dto/entity/site-item-candidate-row.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CurrencyCode } from '@vritti/api-sdk/money';
import { DiscriminatedPayload } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcLeCurrencyCode, RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import type { SiteStockTableRowDto } from './dto/entity/site-stock-table-row.dto';
import { SiteInventoryItemsService } from './services/inventory-items-root.service';

@Controller()
export class InventoryItemsRootController {
  private readonly logger = new Logger(InventoryItemsRootController.name);

  constructor(
    private readonly rootService: SiteInventoryItemsService,
    private readonly itemValuationService: ItemValuationDomainService,
  ) {}

  // Adds an item to the current site with how it is replenished here
  @MessagePattern({ cmd: 'site.inventoryItems.setup.create' })
  addToSite(
    @DiscriminatedPayload('replenishment', CREATE_SITE_ITEM_DTOS) dto: CreateSiteItemDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<InventoryItemSiteDto>> {
    this.logger.log(`site.inventoryItems.setup.create — inventoryItemId: ${dto.inventoryItemId}`);
    return this.rootService.addToSite(dto, headers);
  }

  // Adds the picked items to the current site, each with how it is restocked here, bought by the chosen purchasing
  // group, else the organization's default; refused whole, naming each item that cannot be added
  @MessagePattern({ cmd: 'site.inventoryItems.setup.bulkCreate' })
  bulkAddToSite(
    @Payload() dto: BulkCreateSiteItemsDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.setup.bulkCreate — ${dto.items.length} selected`);
    return this.rootService.bulkAddToSite(dto, headers);
  }

  // Changes how the current site replenishes an item
  @MessagePattern({ cmd: 'site.inventoryItems.setup.update' })
  updateReplenishment(
    @DiscriminatedPayload('replenishment', REPLENISHMENT_DTOS) dto: ReplenishmentDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.setup.update — inventoryItemId: ${dto.inventoryItemId}`);
    return this.rootService.updateReplenishment(dto);
  }

  // Sets an item's price control and valuation price at the current site
  @MessagePattern({ cmd: 'site.inventoryItems.setup.setValuation' })
  setValuation(@Payload() dto: SetValuationDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.setup.setValuation — inventoryItemId: ${dto.inventoryItemId}`);
    return this.itemValuationService.setPrice(dto, headers);
  }

  // Stops the current site buying an item, with why
  @MessagePattern({ cmd: 'site.inventoryItems.setup.block' })
  block(@Payload() dto: BlockSiteItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.setup.block — inventoryItemId: ${dto.inventoryItemId}`);
    return this.rootService.block(dto);
  }

  // Stops the current site buying the ticked items, with one reason for all
  @MessagePattern({ cmd: 'site.inventoryItems.setup.bulkBlock' })
  bulkBlock(@Payload() dto: BulkBlockSiteItemsDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.setup.bulkBlock — ${dto.inventoryItemIds.length} selected`);
    return this.rootService.bulkBlock(dto);
  }

  // Lets the current site buy an item again
  @MessagePattern({ cmd: 'site.inventoryItems.setup.unblock' })
  unblock(@Payload() dto: SiteItemRefDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.setup.unblock — inventoryItemId: ${dto.inventoryItemId}`);
    return this.rootService.unblock(dto.inventoryItemId);
  }

  // Lets the current site buy the ticked items again where it has blocked them
  @MessagePattern({ cmd: 'site.inventoryItems.setup.bulkUnblock' })
  bulkUnblock(@Payload() dto: BulkSiteItemsDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.setup.bulkUnblock — ${dto.inventoryItemIds.length} selected`);
    return this.rootService.bulkUnblock(dto);
  }

  // Sets one purchasing group on the ticked items the current site carries
  @MessagePattern({ cmd: 'site.inventoryItems.setup.bulkSetPurchasingGroup' })
  bulkSetPurchasingGroup(@Payload() dto: BulkSetSiteItemsPurchasingGroupDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.setup.bulkSetPurchasingGroup — ${dto.inventoryItemIds.length} selected`);
    return this.rootService.bulkSetPurchasingGroup(dto);
  }

  // Returns a single master inventory item by ID (shared detail)
  @MessagePattern({ cmd: 'site.inventoryItems.findById' })
  async findById(@Payload() data: { id: string }): Promise<InventoryItemDetailDto> {
    this.logger.log(`inventoryItems.findById — id: ${data.id}`);
    return this.rootService.findById(data.id);
  }

  // Every master item, with how this site carries it and the stock it holds here, by location
  @MessagePattern({ cmd: 'site.inventoryItems.stockTable' })
  async stockTable(
    @Payload() state: TableState,
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<{ result: SiteStockTableRowDto[]; count: number }> {
    this.logger.log('inventoryItems.stockTable');
    return this.rootService.findForStockTable(state, leCurrencyCode as CurrencyCode);
  }

  // Returns one page of the organization's items the current site does not carry yet, to add from
  @MessagePattern({ cmd: 'site.inventoryItems.candidatesTable' })
  candidatesTable(@Payload() state: TableState): Promise<{ result: SiteItemCandidateRowDto[]; count: number }> {
    this.logger.log('site.inventoryItems.candidatesTable');
    return this.rootService.findCandidatesForTable(state);
  }

  // Counts the rows each tab of the item's detail page lists at the current site
  @MessagePattern({ cmd: 'site.inventoryItems.findCounts' })
  findCounts(@Payload() data: { id: string }): Promise<SiteInventoryItemCountsDto> {
    this.logger.log(`site.inventoryItems.findCounts — id: ${data.id}`);
    return this.rootService.findCounts(data.id);
  }

  // Returns how the current site carries an item, or null while it does not
  @MessagePattern({ cmd: 'site.inventoryItems.setup.find' })
  findSiteItem(@Payload() dto: SiteItemRefDto): Promise<InventoryItemSiteDto | null> {
    this.logger.log(`site.inventoryItems.setup.find — inventoryItemId: ${dto.inventoryItemId}`);
    return this.rootService.findSiteItem(dto.inventoryItemId);
  }

  // Returns an item's price control and valuation price at the current site
  @MessagePattern({ cmd: 'site.inventoryItems.setup.findValuation' })
  findValuation(@Payload() dto: SiteItemRefDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<ItemValuationDto> {
    this.logger.log(`site.inventoryItems.setup.findValuation — inventoryItemId: ${dto.inventoryItemId}`);
    return this.itemValuationService.find(dto.inventoryItemId, headers.siteId, headers.leCurrencyCode);
  }

  // Returns the price control an item added to the current site starts with
  @MessagePattern({ cmd: 'site.inventoryItems.setup.findValuationDefault' })
  findValuationDefault(@RpcNatsHeaders() headers: NatsHeaders): Promise<ValuationDefaultDto> {
    this.logger.log('site.inventoryItems.setup.findValuationDefault');
    return this.rootService.findValuationDefault(headers);
  }

  // Removes an item from the current site
  @MessagePattern({ cmd: 'site.inventoryItems.setup.delete' })
  removeFromSite(@Payload() dto: SiteItemRefDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.setup.delete — inventoryItemId: ${dto.inventoryItemId}`);
    return this.rootService.removeFromSite(dto);
  }

  // Removes the selected items from the current site; refused whole while any of them is still in use here
  @MessagePattern({ cmd: 'site.inventoryItems.setup.bulkDelete' })
  bulkRemoveFromSite(@Payload() dto: BulkSiteItemsDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.setup.bulkDelete — ${dto.inventoryItemIds.length} selected`);
    return this.rootService.bulkRemoveFromSite(dto);
  }
}
