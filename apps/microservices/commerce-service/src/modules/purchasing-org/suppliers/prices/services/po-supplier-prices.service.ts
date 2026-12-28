import type { PriceTimelineRowDto } from '@domain/supplier-item-prices/dto/entity/price-timeline.dto';
import type { SupplierItemPriceDto } from '@domain/supplier-item-prices/dto/entity/supplier-item-price.dto';
import type { SupplierItemPriceHistoryDto } from '@domain/supplier-item-prices/dto/entity/supplier-item-price-history.dto';
import type { AddSupplierItemPriceDto } from '@domain/supplier-item-prices/dto/request/add-supplier-item-price.dto';
import type { DeleteSupplierItemPriceWithRightsDto } from '@domain/supplier-item-prices/dto/request/delete-supplier-item-price-with-rights.dto';
import type { UpdateSupplierItemPriceWithRightsDto } from '@domain/supplier-item-prices/dto/request/update-supplier-item-price-with-rights.dto';
import { assertSitesOfPurchasingOrg, type PurchasingOrgWorkspace } from '@domain/supplier-item-prices/price-workspace';
import { SupplierItemPricesDomainService } from '@domain/supplier-item-prices/services/supplier-item-prices.service';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable } from '@nestjs/common';
import type { FilterCondition } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class PoSupplierPricesService {
  constructor(
    private readonly pricesService: SupplierItemPricesDomainService,
    private readonly uomConversionsService: UomConversionsDomainService,
  ) {}

  // Adds a validity-dated price of the purchasing organization, for all its sites or for one of them
  async addPrice(
    dto: AddSupplierItemPriceDto,
    workspace: PurchasingOrgWorkspace,
  ): Promise<CreateResponseDto<SupplierItemPriceDto>> {
    const siteId = dto.siteId ?? null;
    assertSitesOfPurchasingOrg(workspace, [siteId], 'siteId');
    const { inventoryItemId, uomId } = await this.pricesService.findPricedUnit(dto.supplierItemId);
    const priced = await this.uomConversionsService.priceAtUsualContent(inventoryItemId, uomId, dto);
    return this.pricesService.addPrice(priced, { purchasingOrgId: workspace.purchasingOrgId, siteId });
  }

  // Updates a price row's amount, scheme, or end date; one in force beyond its end date only when the caller may
  async updatePrice(dto: UpdateSupplierItemPriceWithRightsDto): Promise<SuccessResponseDto> {
    const { inForce, ...price } = dto;
    const { inventoryItemId, uomId } = await this.pricesService.findUnitOfPrice(price.id);
    const priced = await this.uomConversionsService.priceAtUsualContent(inventoryItemId, uomId, price);
    return this.pricesService.updatePrice(priced, { inForce });
  }

  // Returns one page of the supplier's price lines at the site the table's context names — one of the purchasing
  // org's sites — each with the price it pays there over time; none until such a site is picked
  findPricesForTable(
    supplierId: string,
    state: TableState,
    workspace: PurchasingOrgWorkspace,
  ): Promise<{ result: PriceTimelineRowDto[]; count: number }> {
    const siteId = state.filters.context.find((condition) => condition.field === 'site')?.value;
    if (typeof siteId !== 'string' || !workspace.siteIds.includes(siteId)) {
      return Promise.resolve({ result: [], count: 0 });
    }
    return this.pricesService.findPriceTimelineForTable(
      { supplierId },
      { siteId, purchasingOrgId: workspace.purchasingOrgId },
      state,
    );
  }

  // Returns a supplier item's price history in one currency in the purchasing organization, a line per charted site
  findPriceHistory(
    supplierItemId: string,
    context: FilterCondition[],
    workspace: PurchasingOrgWorkspace,
  ): Promise<SupplierItemPriceHistoryDto> {
    return this.pricesService.findPriceHistory(supplierItemId, context, {
      purchasingOrgId: workspace.purchasingOrgId,
      siteIds: workspace.siteIds,
    });
  }

  // Deletes a scheduled price row, or one in force when the caller may
  deletePrice(dto: DeleteSupplierItemPriceWithRightsDto): Promise<SuccessResponseDto> {
    return this.pricesService.deletePrice(dto.id, { inForce: dto.inForce });
  }
}
