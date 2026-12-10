import { SupplierQuotationDetailDto } from '@domain/supplier-quotations/dto/entity/supplier-quotation.dto';
import type { PoQuotationItemDto } from './po-quotation-item.dto';

export class PoQuotationDetailDto extends SupplierQuotationDetailDto {
  declare items: PoQuotationItemDto[];
  problemLineCount: number;
  orderCurrencyCodes: string[];
  canAddSupplierItems: boolean;
  canAddItemMrps: boolean;
  postedSites: { siteId: string }[];

  // Adds its lines' problems, the supplier's order currencies, what the purchasing org may add and where it's posted
  static of(
    quotation: SupplierQuotationDetailDto,
    orderCurrencyCodes: string[],
    rules: { quotationsAddSupplierItems: boolean; quotationsAddMrps: boolean },
    postedSiteIds: string[],
    items: PoQuotationItemDto[],
  ): PoQuotationDetailDto {
    return Object.assign(new PoQuotationDetailDto(), quotation, {
      items,
      problemLineCount: items.filter((item) => item.problems.length > 0).length,
      orderCurrencyCodes,
      canAddSupplierItems: rules.quotationsAddSupplierItems,
      canAddItemMrps: rules.quotationsAddMrps,
      postedSites: postedSiteIds.map((siteId) => ({ siteId })),
    });
  }
}
