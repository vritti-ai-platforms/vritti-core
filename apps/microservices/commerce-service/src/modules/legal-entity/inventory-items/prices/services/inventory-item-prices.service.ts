import type { ItemSupplierPriceComparisonDto } from '@domain/supplier-item-prices/dto/entity/item-supplier-price-comparison.dto';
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
export class LeInventoryItemPricesService {
  constructor(
    private readonly supplierItemPricesService: SupplierItemPricesDomainService,
    private readonly uomConversionsService: UomConversionsDomainService,
  ) {}

  // Every supplier's standing for the item at the table's context site on its context day in its context purchasing org
  // (one serving the legal entity) — the price in force, per primary unit and after its scheme
  findTable(
    inventoryItemId: string,
    state: TableState,
    headers: NatsHeaders,
  ): Promise<{ result: ItemSupplierPriceComparisonDto[]; count: number }> {
    return this.supplierItemPricesService.findItemPriceComparisonTable(
      inventoryItemId,
      state,
      servingContextPurchasingOrgId(headers, contextPurchasingOrgId(state.filters.context)),
    );
  }

  // The item's price history at one site in the context's purchasing org, per the context's unit (the item's own when
  // none is picked); empty until the context names a purchasing org serving the legal entity
  async findHistory(
    inventoryItemId: string,
    siteId: string,
    context: FilterCondition[],
    headers: NatsHeaders,
  ): Promise<InventoryItemPriceHistoryDto> {
    const purchasingOrgId = servingContextPurchasingOrgId(headers, contextPurchasingOrgId(context));
    if (!purchasingOrgId) return { currency: null, lines: [] };
    const primaryPerUnit = await this.primaryPerPickedUnit(inventoryItemId, conditionValue(context, 'uom'));
    return this.supplierItemPricesService.findItemPriceHistoryAtSite(
      inventoryItemId,
      { siteId, purchasingOrgId },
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
