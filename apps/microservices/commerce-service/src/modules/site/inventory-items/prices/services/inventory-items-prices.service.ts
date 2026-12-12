import type { PriceTimelineRowDto } from '@domain/supplier-item-prices/dto/entity/price-timeline.dto';
import type { InventoryItemPriceHistoryDto } from '@domain/supplier-item-prices/dto/entity/supplier-item-price-history.dto';
import { contextPurchasingOrgId, servingContextPurchasingOrgId } from '@domain/supplier-item-prices/price-workspace';
import { SupplierItemPricesDomainService } from '@domain/supplier-item-prices/services/supplier-item-prices.service';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable } from '@nestjs/common';
import { conditionValue, type FilterCondition } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import Decimal from '@vritti/api-sdk/decimal';
import type { NatsHeaders } from '@vritti/platform/tenancy';

@Injectable()
export class InventoryItemsPricesService {
  constructor(
    private readonly supplierItemPricesService: SupplierItemPricesDomainService,
    private readonly uomConversionsService: UomConversionsDomainService,
  ) {}

  // The item's price lines at the site in the purchasing org the table's context names, each with the most specific
  // price it pays over time; nothing until the context names a purchasing org serving the site
  findForTable(
    inventoryItemId: string,
    state: TableState,
    headers: NatsHeaders,
  ): Promise<{ result: PriceTimelineRowDto[]; count: number }> {
    const purchasingOrgId = servingContextPurchasingOrgId(headers, contextPurchasingOrgId(state.filters.context));
    if (!purchasingOrgId) return Promise.resolve({ result: [], count: 0 });
    return this.supplierItemPricesService.findPriceTimelineForTable(
      { inventoryItemId },
      { siteId: headers.siteId, purchasingOrgId },
      state,
    );
  }

  // The item's price history at the site in the context's purchasing org, per the context's unit (the item's own when
  // none is picked); empty until the context names a purchasing org serving the site
  async findHistory(
    inventoryItemId: string,
    context: FilterCondition[],
    headers: NatsHeaders,
  ): Promise<InventoryItemPriceHistoryDto> {
    const purchasingOrgId = servingContextPurchasingOrgId(headers, contextPurchasingOrgId(context));
    if (!purchasingOrgId) return { currency: null, lines: [] };
    const at = { siteId: headers.siteId, purchasingOrgId };
    const primaryPerUnit = await this.primaryPerPickedUnit(inventoryItemId, conditionValue(context, 'uom'));
    return this.supplierItemPricesService.findItemPriceHistoryAtSite(
      inventoryItemId,
      at,
      context,
      async (supplierUomId) =>
        new Decimal(await this.uomConversionsService.toPrimaryUomQuantity(inventoryItemId, supplierUomId, 1)).dividedBy(
          primaryPerUnit,
        ),
    );
  }

  // How many of the item's primary units one of the picked unit holds; 1 (the item's own unit) when none is picked
  private async primaryPerPickedUnit(inventoryItemId: string, uomId: string | undefined): Promise<Decimal> {
    if (!uomId) return new Decimal(1);
    return new Decimal(await this.uomConversionsService.toPrimaryUomQuantity(inventoryItemId, uomId, 1));
  }
}
