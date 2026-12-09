import { assertSitesOfPurchasingOrg, type PurchasingOrgWorkspace } from '@domain/supplier-item-prices/price-workspace';
import type { SupplierItemPurchasingOrgDto } from '@domain/supplier-items/dto/entity/supplier-item-purchasing-org.dto';
import type { SetSupplierItemPurchasingOrgDto } from '@domain/supplier-items/dto/request/set-supplier-item-purchasing-org.dto';
import { SupplierItemsDomainService } from '@domain/supplier-items/services/supplier-items.service';
import { Injectable } from '@nestjs/common';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class PoSupplierItemsService {
  constructor(private readonly supplierItemsService: SupplierItemsDomainService) {}

  // Sets a supplier item's own lead time and minimum order in the purchasing org, for every site or one of its sites
  setPurchasingData(
    dto: SetSupplierItemPurchasingOrgDto,
    workspace: PurchasingOrgWorkspace,
  ): Promise<SuccessResponseDto> {
    if (dto.siteId) assertSitesOfPurchasingOrg(workspace, [dto.siteId], 'siteId');
    return this.supplierItemsService.setPurchasingOrgData(dto);
  }

  // Returns a supplier item's own lead time and minimum order in the purchasing org, for every site or one of its sites,
  // beside what it falls back to
  findPurchasingData(
    supplierItemId: string,
    siteId: string | null,
    workspace: PurchasingOrgWorkspace,
  ): Promise<SupplierItemPurchasingOrgDto> {
    if (siteId) assertSitesOfPurchasingOrg(workspace, [siteId], 'siteId');
    return this.supplierItemsService.findPurchasingOrgData(supplierItemId, siteId);
  }
}
