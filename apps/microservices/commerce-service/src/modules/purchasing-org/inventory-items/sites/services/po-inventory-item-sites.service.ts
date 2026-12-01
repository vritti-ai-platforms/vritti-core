import type { SetItemPurchasingGroupDto } from '@domain/inventory-item-sites/dto/request/set-item-purchasing-group.dto';
import type { SetSiteItemPurchasingGroupDto } from '@domain/inventory-item-sites/dto/request/set-site-item-purchasing-group.dto';
import type { SetSupplierItemsRequiredDto } from '@domain/inventory-item-sites/dto/request/set-supplier-items-required.dto';
import {
  type AssignedPurchasingGroup,
  InventoryItemSitesDomainService,
} from '@domain/inventory-item-sites/services/inventory-item-sites.service';
import { PurchasingGroupsDomainService } from '@domain/purchasing-groups/services/purchasing-groups.service';
import { Injectable } from '@nestjs/common';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { NatsSiteContext } from '@vritti/api-sdk/nats';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class PoInventoryItemSitesService {
  constructor(
    private readonly siteItemsService: InventoryItemSitesDomainService,
    private readonly purchasingGroupsService: PurchasingGroupsDomainService,
  ) {}

  // Ties buying the item at one of the purchasing organization's sites to its source list there, or frees it
  setSupplierItemsRequired(dto: SetSupplierItemsRequiredDto, sites: NatsSiteContext[]): Promise<SuccessResponseDto> {
    PoInventoryItemSitesService.assertOwnSite(dto.siteId, sites);
    return this.siteItemsService.setSupplierItemsRequired(dto);
  }

  // Sets the purchasing group that buys the item for one of the purchasing organization's sites, or clears it
  async setPurchasingGroup(dto: SetSiteItemPurchasingGroupDto, sites: NatsSiteContext[]): Promise<SuccessResponseDto> {
    PoInventoryItemSitesService.assertOwnSite(dto.siteId, sites);
    return this.siteItemsService.setPurchasingGroup(dto, await this.assignableGroup(dto.purchasingGroupId));
  }

  // Sets one purchasing group on the item at every site of the purchasing organization that carries it, or clears it
  async setPurchasingGroupOnAllSites(dto: SetItemPurchasingGroupDto): Promise<SuccessResponseDto> {
    const group = await this.assignableGroup(dto.purchasingGroupId);
    return this.siteItemsService.setPurchasingGroupOnAllSites(dto.inventoryItemId, group);
  }

  // The group to set, rejecting an inactive one; null clears it
  private async assignableGroup(purchasingGroupId: string | null): Promise<AssignedPurchasingGroup | null> {
    return purchasingGroupId
      ? this.purchasingGroupsService.requireAssignable(purchasingGroupId, 'purchasingGroupId')
      : null;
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
