import type { SupplierItemPriceDto } from '@domain/supplier-item-prices/dto/entity/supplier-item-price.dto';
import type { SupplierItemPriceHistoryDto } from '@domain/supplier-item-prices/dto/entity/supplier-item-price-history.dto';
import type { AddSupplierItemPriceDto } from '@domain/supplier-item-prices/dto/request/add-supplier-item-price.dto';
import type { UpdateSupplierItemPriceDto } from '@domain/supplier-item-prices/dto/request/update-supplier-item-price.dto';
import { assertSitesOfPurchasingOrg, type PurchasingOrgWorkspace } from '@domain/supplier-item-prices/price-workspace';
import { SupplierItemPricesDomainService } from '@domain/supplier-item-prices/services/supplier-item-prices.service';
import { Injectable } from '@nestjs/common';
import type { FilterCondition } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class PoSupplierPricesService {
  constructor(private readonly pricesService: SupplierItemPricesDomainService) {}

  // Adds a validity-dated price of the purchasing organization, for all its sites or for one of them
  addPrice(
    dto: AddSupplierItemPriceDto,
    workspace: PurchasingOrgWorkspace,
  ): Promise<CreateResponseDto<SupplierItemPriceDto>> {
    const siteId = dto.siteId ?? null;
    assertSitesOfPurchasingOrg(workspace, [siteId], 'siteId');
    return this.pricesService.addPrice(dto, { purchasingOrgId: workspace.purchasingOrgId, siteId });
  }

  // Updates a price row's amount, scheme, or end date
  updatePrice(dto: UpdateSupplierItemPriceDto): Promise<SuccessResponseDto> {
    return this.pricesService.updatePrice(dto);
  }

  // Returns a supplier item's price timeline in the purchasing organization
  findPricesForTable(
    supplierItemId: string,
    state: TableState,
    workspace: PurchasingOrgWorkspace,
  ): Promise<{ result: SupplierItemPriceDto[]; count: number }> {
    return this.pricesService.findPricesForTable(supplierItemId, state, workspace.purchasingOrgId);
  }

  // Returns a supplier item's price windows in one currency in the purchasing organization, for all sites or at the
  // context's site
  findPriceHistory(
    supplierItemId: string,
    context: FilterCondition[],
    workspace: PurchasingOrgWorkspace,
  ): Promise<SupplierItemPriceHistoryDto> {
    return this.pricesService.findPriceHistory(supplierItemId, context, { purchasingOrgId: workspace.purchasingOrgId });
  }

  // Deletes a future price row
  deletePrice(id: string): Promise<SuccessResponseDto> {
    return this.pricesService.deletePrice(id);
  }
}
