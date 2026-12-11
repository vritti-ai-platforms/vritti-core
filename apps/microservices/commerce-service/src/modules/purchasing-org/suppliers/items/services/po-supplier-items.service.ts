import { assertSitesOfPurchasingOrg, type PurchasingOrgWorkspace } from '@domain/supplier-item-prices/price-workspace';
import type { SupplierItemPurchasingDataRowDto } from '@domain/supplier-items/dto/entity/supplier-item-purchasing-data-row.dto';
import type { BulkSetSupplierItemPurchasingDataDto } from '@domain/supplier-items/dto/request/bulk-set-supplier-item-purchasing-data.dto';
import type { DeleteSupplierItemPurchasingDataDto } from '@domain/supplier-items/dto/request/delete-supplier-item-purchasing-data.dto';
import type { SetSupplierItemPurchasingDataDto } from '@domain/supplier-items/dto/request/set-supplier-item-purchasing-data.dto';
import { SupplierItemsDomainService } from '@domain/supplier-items/services/supplier-items.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import _ from '@vritti/api-sdk/lodash';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class PoSupplierItemsService {
  constructor(private readonly supplierItemsService: SupplierItemsDomainService) {}

  // Sets a supplier item's own lead time and minimum order in the purchasing org, for every site or one of its sites
  set(dto: SetSupplierItemPurchasingDataDto, workspace: PurchasingOrgWorkspace): Promise<SuccessResponseDto> {
    if (dto.siteId) assertSitesOfPurchasingOrg(workspace, [dto.siteId], 'siteId');
    return this.supplierItemsService.setPurchasingData(dto);
  }

  // Sets the supplier's items' own lead time or minimum order, for every site or one of the purchasing org's sites
  bulkSet(dto: BulkSetSupplierItemPurchasingDataDto, workspace: PurchasingOrgWorkspace): Promise<SuccessResponseDto> {
    assertSitesOfPurchasingOrg(workspace, _.map(dto.targets, 'siteId'), 'targets');
    return this.supplierItemsService.bulkSetPurchasingData(dto);
  }

  // Returns one page of the supplier's items with the lead time and minimum order in force at the table's site, one of
  // the purchasing org's sites
  findForTable(
    supplierId: string,
    state: TableState,
    workspace: PurchasingOrgWorkspace,
  ): Promise<{ result: SupplierItemPurchasingDataRowDto[]; count: number }> {
    assertSitesOfPurchasingOrg(workspace, [SupplierItemsDomainService.purchasingDataSiteId(state) ?? null], 'site');
    return this.supplierItemsService.findPurchasingDataForTable(supplierId, state);
  }

  // Removes the supplier's items' purchasing data records, each at one site or every site of the purchasing org
  delete(dto: DeleteSupplierItemPurchasingDataDto, workspace: PurchasingOrgWorkspace): Promise<SuccessResponseDto> {
    assertSitesOfPurchasingOrg(workspace, _.map(dto.targets, 'siteId'), 'targets');
    return this.supplierItemsService.deletePurchasingData(dto);
  }
}
