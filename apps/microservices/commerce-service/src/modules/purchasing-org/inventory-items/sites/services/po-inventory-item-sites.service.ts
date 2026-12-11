import type { ItemSiteSourcingRowDto } from '@domain/inventory-item-sites/dto/entity/item-site-sourcing-row.dto';
import type { SetItemPurchasingGroupDto } from '@domain/inventory-item-sites/dto/request/set-item-purchasing-group.dto';
import type { SetSiteItemPurchasingGroupDto } from '@domain/inventory-item-sites/dto/request/set-site-item-purchasing-group.dto';
import type { SetSourcingRulesRequiredDto } from '@domain/inventory-item-sites/dto/request/set-sourcing-rules-required.dto';
import { InventoryItemSitesDomainService } from '@domain/inventory-item-sites/services/inventory-item-sites.service';
import { PurchasingGroupsDomainService } from '@domain/purchasing-groups/services/purchasing-groups.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsSiteContext } from '@vritti/platform/tenancy';

@Injectable()
export class PoInventoryItemSitesService {
  constructor(
    private readonly siteItemsService: InventoryItemSitesDomainService,
    private readonly purchasingGroupsService: PurchasingGroupsDomainService,
  ) {}

  // Ties buying the item at one of the purchasing organization's sites to its sourcing rules there, or frees it
  setSourcingRulesRequired(dto: SetSourcingRulesRequiredDto, sites: NatsSiteContext[]): Promise<SuccessResponseDto> {
    PoInventoryItemSitesService.assertOwnSite(dto.siteId, sites);
    return this.siteItemsService.setSourcingRulesRequired(dto);
  }

  // Sets the purchasing group that buys the item for one of the purchasing organization's sites
  async setPurchasingGroup(dto: SetSiteItemPurchasingGroupDto, sites: NatsSiteContext[]): Promise<SuccessResponseDto> {
    PoInventoryItemSitesService.assertOwnSite(dto.siteId, sites);
    return this.siteItemsService.setPurchasingGroup(
      dto,
      await this.purchasingGroupsService.requireAssignable(dto.purchasingGroupId, 'purchasingGroupId'),
    );
  }

  // Sets one purchasing group on the item at every site of the purchasing organization that carries it
  async setPurchasingGroupOnAllSites(dto: SetItemPurchasingGroupDto): Promise<SuccessResponseDto> {
    const group = await this.purchasingGroupsService.requireAssignable(dto.purchasingGroupId, 'purchasingGroupId');
    return this.siteItemsService.setPurchasingGroupOnAllSites(dto.inventoryItemId, group);
  }

  // Returns one page of the items the purchasing organization's sites carry with how each site sources them
  findForTable(state: TableState): Promise<{ result: ItemSiteSourcingRowDto[]; count: number }> {
    return this.siteItemsService.findSourcingForTable(state);
  }

  // Rejects a site that is not one of the purchasing organization's
  private static assertOwnSite(siteId: string | undefined, sites: NatsSiteContext[]): void {
    if (siteId && sites.some((site) => site.siteId === siteId)) return;
    throw new BadRequestException({
      label: 'Site Not In Purchasing Organization',
      detail: 'Purchasing data can only be set for sites of this purchasing organization.',
      errors: [{ field: 'siteId', message: 'Not a site of this purchasing organization' }],
    });
  }
}
