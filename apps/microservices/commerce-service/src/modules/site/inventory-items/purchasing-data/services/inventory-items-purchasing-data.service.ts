import {
  assertServingPurchasingOrg,
  contextPurchasingOrgId,
  servingContextPurchasingOrgId,
} from '@domain/supplier-item-prices/price-workspace';
import type {
  ItemUnitFactor,
  SupplierItemPurchasingDataRowDto,
} from '@domain/supplier-items/dto/entity/supplier-item-purchasing-data-row.dto';
import type { DeleteSitePurchasingDataDto } from '@domain/supplier-items/dto/request/delete-site-purchasing-data.dto';
import type { SetSitePurchasingDataDto } from '@domain/supplier-items/dto/request/set-site-purchasing-data.dto';
import { SupplierItemsDomainService } from '@domain/supplier-items/services/supplier-items.service';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';

@Injectable()
export class InventoryItemsPurchasingDataService {
  constructor(
    private readonly supplierItemsService: SupplierItemsDomainService,
    private readonly uomConversionsService: UomConversionsDomainService,
  ) {}

  // Sets the site's own lead time and minimum order for one of the item's supplier items in a purchasing org serving it
  set(dto: SetSitePurchasingDataDto, headers: NatsHeaders): Promise<SuccessResponseDto> {
    assertServingPurchasingOrg(headers, dto.purchasingOrganizationId);
    return this.supplierItemsService.setSitePurchasingData(dto, headers.siteId);
  }

  // Returns one page of the item's supplier items with the price, lead time and minimum order in force at the site in the
  // purchasing org the table's context names; nothing until it names one serving the site
  findForTable(
    inventoryItemId: string,
    state: TableState,
    headers: NatsHeaders,
  ): Promise<{ result: SupplierItemPurchasingDataRowDto[]; count: number }> {
    const purchasingOrgId = servingContextPurchasingOrgId(headers, contextPurchasingOrgId(state.filters.context));
    if (!purchasingOrgId) return Promise.resolve({ result: [], count: 0 });
    return this.supplierItemsService.findPurchasingDataForTable(
      { inventoryItemId },
      { siteId: headers.siteId, purchasingOrgId },
      state,
      (pairs) => this.unitFactors(pairs),
    );
  }

  // Removes the site's own lead time and minimum order for one of the item's supplier items in a purchasing org
  delete(dto: DeleteSitePurchasingDataDto, headers: NatsHeaders): Promise<SuccessResponseDto> {
    assertServingPurchasingOrg(headers, dto.purchasingOrganizationId);
    return this.supplierItemsService.deleteSitePurchasingData(dto, headers.siteId);
  }

  // Primary units per unit for the given items' units, through the shared conversion rules
  private async unitFactors(pairs: { inventoryItemId: string; uomId: string }[]): Promise<ItemUnitFactor> {
    const factors = await this.uomConversionsService.resolveFactors(pairs);
    return (inventoryItemId, uomId) => factors.get(inventoryItemId, uomId);
  }
}
