import type { PriceAtSite } from '@domain/supplier-item-prices/repositories/supplier-item-prices.repository';
import { SupplierItemPricesDomainService } from '@domain/supplier-item-prices/services/supplier-item-prices.service';
import { Injectable } from '@nestjs/common';
import _ from '@vritti/api-sdk/lodash';
import type { SelectQueryResult } from '@vritti/api-sdk/select';

@Injectable()
export class SupplierPickerPricesService {
  constructor(private readonly supplierItemPricesService: SupplierItemPricesDomainService) {}

  // Adds to each supplier option (valued by supplier id) as `itemPrice` what it charges on the day (today when none is
  // given) for the item in the unit at the site, the site's override price else the purchasing organization's, null when
  // it has none in force in that unit
  async withItemPrice(
    result: SelectQueryResult,
    inventoryItemId: string,
    uomId: string,
    at: PriceAtSite,
    onDate?: string,
  ): Promise<SelectQueryResult> {
    const prices = await this.supplierItemPricesService.findPricesInForceBySupplier(
      inventoryItemId,
      uomId,
      at,
      _.uniq(result.options.map((option) => String(option.value))),
      onDate,
    );
    return {
      ...result,
      options: result.options.map((option) => ({
        ...option,
        additionals: { ...option.additionals, itemPrice: prices.get(String(option.value)) ?? null },
      })),
    };
  }
}
