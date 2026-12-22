import type { PriceAtSite } from '@domain/supplier-item-prices/repositories/supplier-item-prices.repository';
import { SupplierItemPricesDomainService } from '@domain/supplier-item-prices/services/supplier-item-prices.service';
import type { SiteTermsAt } from '@domain/supplier-items/repositories/supplier-items.repository';
import { SupplierItemsDomainService } from '@domain/supplier-items/services/supplier-items.service';
import { Injectable } from '@nestjs/common';
import _ from '@vritti/api-sdk/lodash';
import type { SelectQueryResult } from '@vritti/api-sdk/select';

@Injectable()
export class SupplierPickerPricesService {
  constructor(
    private readonly supplierItemPricesService: SupplierItemPricesDomainService,
    private readonly supplierItemsService: SupplierItemsDomainService,
  ) {}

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

  // Adds to each supplier option (valued by supplier id) as `leadTimeDays` its lead time for the item at the site, in the
  // unit when one is given, null when it has none set or does not sell the item
  async withLeadTime(
    result: SelectQueryResult,
    inventoryItemId: string,
    uomId: string | undefined,
    at: SiteTermsAt,
  ): Promise<SelectQueryResult> {
    const leadTimes = await this.supplierItemsService.findLeadTimesBySupplier(
      result.options.map((option) => String(option.value)),
      at,
      inventoryItemId,
      uomId,
    );
    return {
      ...result,
      options: result.options.map((option) => ({
        ...option,
        additionals: { ...option.additionals, leadTimeDays: leadTimes.get(String(option.value)) ?? null },
      })),
    };
  }
}
