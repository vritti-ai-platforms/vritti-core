import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export type SupplierSiteItemTermsRow = {
  supplierSiteItemId: string | null;
  siteIsPreferred: boolean | null;
  siteIsBlocked: boolean | null;
  siteValidFrom: string | null;
  siteValidTo: string | null;
  inForceLeadTimeDays: number;
  inForceMinOrderQuantity: number | null;
  currentUnitPrice: bigint | null;
  currentCurrencyCode: string | null;
  currentSchemeBuyQty: number | null;
  currentSchemeFreeQty: number | null;
  currentTaxInclusive: boolean | null;
};

// One site's terms for a supplier item — its source list entry, and the lead time, minimum order and price in force
// today in the purchasing org it buys through
export class SupplierSiteItemTermsDto {
  supplierSiteItemId: string | null;
  isPreferred: boolean;
  isBlocked: boolean;
  validFrom: string | null;
  validTo: string | null;
  leadTimeDays: number;
  minOrderQuantity: number | null;
  unitPrice: CurrencyAmountDto | null;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
  hasScheme: boolean;
  taxInclusive: boolean;

  // Copies one site's terms onto a DTO
  static assign<T extends SupplierSiteItemTermsDto>(dto: T, row: SupplierSiteItemTermsRow): T {
    dto.supplierSiteItemId = row.supplierSiteItemId ?? null;
    dto.isPreferred = row.siteIsPreferred ?? false;
    dto.isBlocked = row.siteIsBlocked ?? false;
    dto.validFrom = row.siteValidFrom ?? null;
    dto.validTo = row.siteValidTo ?? null;
    dto.leadTimeDays = row.inForceLeadTimeDays;
    dto.minOrderQuantity = row.inForceMinOrderQuantity ?? null;
    dto.unitPrice = row.currentCurrencyCode
      ? CurrencyAmountDto.from(row.currentUnitPrice, row.currentCurrencyCode)
      : null;
    dto.schemeBuyQty = row.currentSchemeBuyQty ?? null;
    dto.schemeFreeQty = row.currentSchemeFreeQty ?? null;
    dto.hasScheme = dto.schemeBuyQty != null && dto.schemeFreeQty != null;
    dto.taxInclusive = row.currentTaxInclusive ?? false;
    return dto;
  }
}
