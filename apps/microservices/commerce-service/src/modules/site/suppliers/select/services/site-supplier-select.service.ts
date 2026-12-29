import type { PriceAtSite } from '@domain/supplier-item-prices/repositories/supplier-item-prices.repository';
import {
  type PricedSiteSupplierSelectQueryDto,
  type SITE_SUPPLIER_SELECT_MODES,
  SiteSupplierSelectModeValues,
} from '@domain/supplier-terms/dto/request/site-supplier-select-query.dto';
import type { SiteSupplierSelectFilters } from '@domain/supplier-terms/repositories/site-supplier-select.repository';
import { SupplierTermsDomainService } from '@domain/supplier-terms/services/supplier-terms.service';
import { Injectable } from '@nestjs/common';
import { requestsAdditional, type SelectModeQueryOf, type SelectQueryResult } from '@vritti/api-sdk/select';
import { PurchasingRulesService } from '@/modules/site/purchasing-rules/services/purchasing-rules.service';
import { SupplierPickerPricesService } from '@/modules/site/purchasing-rules/services/supplier-picker-prices.service';

@Injectable()
export class SiteSupplierSelectService {
  constructor(
    private readonly supplierTermsService: SupplierTermsDomainService,
    private readonly purchasingRulesService: PurchasingRulesService,
    private readonly supplierPickerPricesService: SupplierPickerPricesService,
  ) {}

  // Returns supplier options for the site's pickers in the request's mode, one for each job: order and delivery list who
  // can be ordered from, receipt the outside ones of those, invoice every outside supplier enrolled, and priced gives
  // each one's price for an item in the picker's unit at the site
  findForSelect(
    at: PriceAtSite,
    query: SelectModeQueryOf<typeof SITE_SUPPLIER_SELECT_MODES>,
  ): Promise<SelectQueryResult> {
    const listed = { purchasingOrgId: at.purchasingOrgId, sourcingRuleSiteId: at.siteId };
    const orderable = { ...listed, activeOnly: true, orderableOnly: true };
    switch (query.mode) {
      case SiteSupplierSelectModeValues.PRICED:
        return this.findPricedForSelect(at, query);
      case SiteSupplierSelectModeValues.RECEIPT:
        return this.supplierTermsService.findSuppliersForSelect(query, { ...orderable, outsideOnly: true });
      case SiteSupplierSelectModeValues.INVOICE:
        return this.supplierTermsService.findSuppliersForSelect(query, { ...listed, outsideOnly: true });
      default:
        return this.supplierTermsService.findSuppliersForSelect(query, {
          ...orderable,
          internalOnly: query.internalOnly,
        });
    }
  }

  // Lists the suppliers for an item, adding each one's price today at the site and its lead time for the item, each only
  // when the picker asks for it
  private async findPricedForSelect(
    at: PriceAtSite,
    query: PricedSiteSupplierSelectQueryDto,
  ): Promise<SelectQueryResult> {
    const result = await this.supplierTermsService.findPricedSuppliersForSelect(query, {
      ...(await this.pricedFilters(at, query)),
      pricedItemId: query.pricedItemId,
    });
    const priced = requestsAdditional(query, 'itemPrice')
      ? await this.supplierPickerPricesService.withItemPrice(result, query.pricedItemId, query.pricedUomId, at, {
          quantity: query.pricedQuantity,
        })
      : result;
    if (!requestsAdditional(query, 'leadTimeDays')) return priced;
    return this.supplierPickerPricesService.withLeadTime(priced, query.pricedItemId, query.pricedUomId, at);
  }

  // The filters a priced picker lists by; the site's purchasing rules decide which suppliers stay for the item
  private async pricedFilters(
    { siteId, purchasingOrgId }: PriceAtSite,
    query: PricedSiteSupplierSelectQueryDto,
  ): Promise<SiteSupplierSelectFilters> {
    const picker = await this.purchasingRulesService.findSupplierPicker(siteId, {
      inventoryItemId: query.pricedItemId,
      onlySupplying: query.onlySupplying,
    });
    return {
      purchasingOrgId,
      activeOnly: query.activeOnly,
      internalOnly: query.internalOnly,
      supplyingInventoryItemIds: picker.itemIds,
      onlySupplying: picker.onlySupplying,
      sourcingRuleSiteId: siteId,
      onlySourced: picker.onlySourced,
    };
  }
}
