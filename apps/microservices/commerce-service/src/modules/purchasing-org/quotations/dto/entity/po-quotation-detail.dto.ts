import { SupplierQuotationDetailDto } from '@domain/supplier-quotations/dto/entity/supplier-quotation.dto';

export class PoQuotationDetailDto extends SupplierQuotationDetailDto {
  orderCurrencyCodes: string[];
  canAddSupplierItems: boolean;
  canAddItemMrps: boolean;

  // Adds the currencies the purchasing organization orders from the quotation's supplier in, and what the organization
  // lets it add while quoting: items the supplier has none for yet, and new MRPs
  static of(
    quotation: SupplierQuotationDetailDto,
    orderCurrencyCodes: string[],
    rules: { quotationsAddSupplierItems: boolean; quotationsAddMrps: boolean },
  ): PoQuotationDetailDto {
    return Object.assign(new PoQuotationDetailDto(), quotation, {
      orderCurrencyCodes,
      canAddSupplierItems: rules.quotationsAddSupplierItems,
      canAddItemMrps: rules.quotationsAddMrps,
    });
  }
}
