import type { InventoryItemSiteDto } from '@domain/inventory-item-sites/dto/entity/inventory-item-site.dto';
import type { ValuationDefaultDto } from '@domain/inventory-item-sites/dto/entity/valuation-default.dto';
import { BlockSiteItemDto } from '@domain/inventory-item-sites/dto/request/block-site-item.dto';
import {
  CREATE_SITE_ITEM_DTOS,
  type CreateSiteItemDto,
} from '@domain/inventory-item-sites/dto/request/create-site-item.dto';
import { REPLENISHMENT_DTOS, type ReplenishmentDto } from '@domain/inventory-item-sites/dto/request/replenishment.dto';
import { SiteItemRefDto } from '@domain/inventory-item-sites/dto/request/site-item-ref.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableFilters } from '@vritti/api-sdk/data-table';
import type { CurrencyCode } from '@vritti/api-sdk/money';
import { DiscriminatedPayload } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcLeCurrencyCode, RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import type { ItemStockBySiteViewDto } from './dto/entity/item-stock-by-site-view.dto';
import { LeInventoryItemSitesService } from './services/inventory-item-sites.service';

@Controller()
export class LeInventoryItemSitesController {
  private readonly logger = new Logger(LeInventoryItemSitesController.name);

  constructor(private readonly service: LeInventoryItemSitesService) {}

  // Adds the item to one of the legal entity's sites with how it is replenished there
  @MessagePattern({ cmd: 'le.inventoryItems.sites.create' })
  create(
    @DiscriminatedPayload('replenishment', CREATE_SITE_ITEM_DTOS) dto: CreateSiteItemDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<InventoryItemSiteDto>> {
    this.logger.log(`le.inventoryItems.sites.create — inventoryItemId: ${dto.inventoryItemId}, siteId: ${dto.siteId}`);
    return this.service.create(dto, headers);
  }

  // Changes how one of the legal entity's sites replenishes the item
  @MessagePattern({ cmd: 'le.inventoryItems.sites.update' })
  update(
    @DiscriminatedPayload('replenishment', REPLENISHMENT_DTOS) dto: ReplenishmentDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`le.inventoryItems.sites.update — inventoryItemId: ${dto.inventoryItemId}, siteId: ${dto.siteId}`);
    return this.service.update(dto);
  }

  // Stops one of the legal entity's sites buying the item, with why
  @MessagePattern({ cmd: 'le.inventoryItems.sites.block' })
  block(@Payload() dto: BlockSiteItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.inventoryItems.sites.block — inventoryItemId: ${dto.inventoryItemId}, siteId: ${dto.siteId}`);
    return this.service.block(dto);
  }

  // Lets one of the legal entity's sites buy the item again
  @MessagePattern({ cmd: 'le.inventoryItems.sites.unblock' })
  unblock(@Payload() dto: SiteItemRefDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.inventoryItems.sites.unblock — inventoryItemId: ${dto.inventoryItemId}, siteId: ${dto.siteId}`);
    return this.service.unblock(dto);
  }

  // The legal entity's sites that carry the item, with the stock each holds by location and whether each passes the
  // table's status filter; core pages the sites and attaches these rows
  @MessagePattern({ cmd: 'le.inventoryItems.sites.bySite' })
  bySite(
    @Payload() data: { inventoryItemId: string; filters: TableFilters },
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<ItemStockBySiteViewDto> {
    this.logger.log(`le.inventoryItems.sites.bySite — inventoryItemId: ${data.inventoryItemId}`);
    return this.service.findStockBySite(data.inventoryItemId, data.filters, leCurrencyCode as CurrencyCode);
  }

  // The legal entity's sites that already carry the item
  @MessagePattern({ cmd: 'le.inventoryItems.sites.siteIds' })
  siteIds(@Payload() data: { inventoryItemId: string }): Promise<string[]> {
    this.logger.log(`le.inventoryItems.sites.siteIds — inventoryItemId: ${data.inventoryItemId}`);
    return this.service.findSiteIds(data.inventoryItemId);
  }

  // Returns the price control an item added to one of the legal entity's sites starts with
  @MessagePattern({ cmd: 'le.inventoryItems.sites.findValuationDefault' })
  findValuationDefault(@RpcNatsHeaders() headers: NatsHeaders): Promise<ValuationDefaultDto> {
    this.logger.log('le.inventoryItems.sites.findValuationDefault');
    return this.service.findValuationDefault(headers.legalEntityId);
  }

  // Removes the item from one of the legal entity's sites
  @MessagePattern({ cmd: 'le.inventoryItems.sites.delete' })
  delete(@Payload() dto: SiteItemRefDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.inventoryItems.sites.delete — inventoryItemId: ${dto.inventoryItemId}, siteId: ${dto.siteId}`);
    return this.service.delete(dto);
  }
}
