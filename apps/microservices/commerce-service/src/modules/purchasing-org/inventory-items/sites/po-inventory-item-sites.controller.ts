import type { ItemSiteSourcingRowDto } from '@domain/inventory-item-sites/dto/entity/item-site-sourcing-row.dto';
import { SetItemPurchasingGroupDto } from '@domain/inventory-item-sites/dto/request/set-item-purchasing-group.dto';
import { SetSiteItemPurchasingGroupDto } from '@domain/inventory-item-sites/dto/request/set-site-item-purchasing-group.dto';
import { SetSourcingRulesRequiredDto } from '@domain/inventory-item-sites/dto/request/set-sourcing-rules-required.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type NatsSiteContext } from '@vritti/platform/tenancy';
import { RpcSiteContexts } from '@vritti/platform/tenancy/nats';
import { PoInventoryItemSitesService } from './services/po-inventory-item-sites.service';

@Controller()
export class PoInventoryItemSitesController {
  private readonly logger = new Logger(PoInventoryItemSitesController.name);

  constructor(private readonly service: PoInventoryItemSitesService) {}

  // Ties buying the item at one of the purchasing organization's sites to its sourcing rules there, or frees it
  @MessagePattern({ cmd: 'po.inventoryItems.sites.setSourcingRulesRequired' })
  setSourcingRulesRequired(
    @Payload() dto: SetSourcingRulesRequiredDto,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `po.inventoryItems.sites.setSourcingRulesRequired — inventoryItemId: ${dto.inventoryItemId}, siteId: ${dto.siteId}`,
    );
    return this.service.setSourcingRulesRequired(dto, sites);
  }

  // Sets the purchasing group that buys the item for one of the purchasing organization's sites, or clears it
  @MessagePattern({ cmd: 'po.inventoryItems.sites.setPurchasingGroup' })
  setPurchasingGroup(
    @Payload() dto: SetSiteItemPurchasingGroupDto,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `po.inventoryItems.sites.setPurchasingGroup — inventoryItemId: ${dto.inventoryItemId}, siteId: ${dto.siteId}`,
    );
    return this.service.setPurchasingGroup(dto, sites);
  }

  // Sets one purchasing group on the item at every site of the purchasing organization that carries it, or clears it
  @MessagePattern({ cmd: 'po.inventoryItems.sites.setPurchasingGroupOnAllSites' })
  setPurchasingGroupOnAllSites(@Payload() dto: SetItemPurchasingGroupDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.inventoryItems.sites.setPurchasingGroupOnAllSites — inventoryItemId: ${dto.inventoryItemId}`);
    return this.service.setPurchasingGroupOnAllSites(dto);
  }

  // Returns one page of the items the purchasing organization's sites carry with how each site sources them
  @MessagePattern({ cmd: 'po.inventoryItems.sites.table' })
  table(@Payload() state: TableState): Promise<{ result: ItemSiteSourcingRowDto[]; count: number }> {
    this.logger.log('po.inventoryItems.sites.table');
    return this.service.findForTable(state);
  }
}
