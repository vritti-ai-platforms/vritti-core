import type { ItemSupplierPriceDto } from '@domain/supplier-item-prices/dto/entity/supplier-item-price.dto';
import type { InventoryItemPriceHistoryDto } from '@domain/supplier-item-prices/dto/entity/supplier-item-price-history.dto';
import type { PriceAtSite } from '@domain/supplier-item-prices/repositories/supplier-item-prices.repository';
import { SupplierItemPricesDomainService } from '@domain/supplier-item-prices/services/supplier-item-prices.service';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable } from '@nestjs/common';
import { conditionValue, type FilterCondition } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import Decimal from '@vritti/api-sdk/decimal';

@Injectable()
export class InventoryItemsPricesService {
  constructor(
    private readonly supplierItemPricesService: SupplierItemPricesDomainService,
    private readonly uomConversionsService: UomConversionsDomainService,
  ) {}

  // Every supplier's price rows for the item at the site — its overrides and its purchasing organization's — paginated
  findForTable(
    inventoryItemId: string,
    at: PriceAtSite,
    state: TableState,
  ): Promise<{ result: ItemSupplierPriceDto[]; count: number }> {
    return this.supplierItemPricesService.findItemPricesAtSiteForTable(inventoryItemId, at, state);
  }

  // The item's price history at the site, per the context's unit (the item's own when none is picked)
  async findHistory(
    inventoryItemId: string,
    at: PriceAtSite,
    context: FilterCondition[],
  ): Promise<InventoryItemPriceHistoryDto> {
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
