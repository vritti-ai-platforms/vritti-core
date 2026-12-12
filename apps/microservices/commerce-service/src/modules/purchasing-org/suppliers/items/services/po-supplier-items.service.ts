import { assertSitesOfPurchasingOrg, type PurchasingOrgWorkspace } from '@domain/supplier-item-prices/price-workspace';
import type {
  ItemUnitFactor,
  SupplierItemPurchasingDataRowDto,
} from '@domain/supplier-items/dto/entity/supplier-item-purchasing-data-row.dto';
import type { BulkSetSupplierItemPurchasingDataDto } from '@domain/supplier-items/dto/request/bulk-set-supplier-item-purchasing-data.dto';
import type { DeleteSupplierItemPurchasingDataDto } from '@domain/supplier-items/dto/request/delete-supplier-item-purchasing-data.dto';
import type { SetSupplierItemPurchasingDataDto } from '@domain/supplier-items/dto/request/set-supplier-item-purchasing-data.dto';
import { SupplierItemsDomainService } from '@domain/supplier-items/services/supplier-items.service';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import _ from '@vritti/api-sdk/lodash';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class PoSupplierItemsService {
  constructor(
    private readonly supplierItemsService: SupplierItemsDomainService,
    private readonly uomConversionsService: UomConversionsDomainService,
  ) {}

  // Sets a supplier item's own lead time and minimum order in the purchasing org, for every site or one of its sites
  set(dto: SetSupplierItemPurchasingDataDto, workspace: PurchasingOrgWorkspace): Promise<SuccessResponseDto> {
    if (dto.siteId) assertSitesOfPurchasingOrg(workspace, [dto.siteId], 'siteId');
    return this.supplierItemsService.setPurchasingData(dto, workspace.purchasingOrgId);
  }

  // Sets the supplier's items' own lead time or minimum order, for every site or one of the purchasing org's sites
  bulkSet(dto: BulkSetSupplierItemPurchasingDataDto, workspace: PurchasingOrgWorkspace): Promise<SuccessResponseDto> {
    assertSitesOfPurchasingOrg(workspace, _.map(dto.targets, 'siteId'), 'targets');
    return this.supplierItemsService.bulkSetPurchasingData(dto, workspace.purchasingOrgId);
  }

  // Returns one page of the supplier's items with the lead time and minimum order in force at the table's site, one of
  // the purchasing org's sites
  findForTable(
    supplierId: string,
    state: TableState,
    workspace: PurchasingOrgWorkspace,
  ): Promise<{ result: SupplierItemPurchasingDataRowDto[]; count: number }> {
    const siteId = SupplierItemsDomainService.purchasingDataSiteId(state);
    if (!siteId) return Promise.resolve({ result: [], count: 0 });
    assertSitesOfPurchasingOrg(workspace, [siteId], 'site');
    return this.supplierItemsService.findPurchasingDataForTable(
      { supplierId },
      { siteId, purchasingOrgId: workspace.purchasingOrgId },
      state,
      (pairs) => this.unitFactors(pairs),
    );
  }

  // Removes the supplier's items' purchasing data records, each at one site or every site of the purchasing org
  delete(dto: DeleteSupplierItemPurchasingDataDto, workspace: PurchasingOrgWorkspace): Promise<SuccessResponseDto> {
    assertSitesOfPurchasingOrg(workspace, _.map(dto.targets, 'siteId'), 'targets');
    return this.supplierItemsService.deletePurchasingData(dto, workspace.purchasingOrgId);
  }

  // Primary units per unit for the given items' units, through the shared conversion rules
  private async unitFactors(pairs: { inventoryItemId: string; uomId: string }[]): Promise<ItemUnitFactor> {
    const factors = await this.uomConversionsService.resolveFactors(pairs);
    return (inventoryItemId, uomId) => factors.get(inventoryItemId, uomId);
  }
}
