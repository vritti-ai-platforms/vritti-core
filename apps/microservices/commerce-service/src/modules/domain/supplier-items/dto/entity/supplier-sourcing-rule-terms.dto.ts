import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export type SupplierSourcingRuleTermsRow = {
  supplierSourcingRuleId: string | null;
  siteIsPreferred: boolean | null;
  siteIsBlocked: boolean | null;
  siteValidFrom: string | null;
  siteValidTo: string | null;
  inForceLeadTimeDays: number;
  inForceMinOrderQuantity: number | null;
  inForceOrderMultiple: number | null;
  currentUnitPrice: bigint | null;
  currentCurrencyCode: string | null;
  currentSchemeBuyQty: number | null;
  currentSchemeFreeQty: number | null;
};

export class SupplierSourcingRuleTermsDto {
  supplierSourcingRuleId: string | null;
  isPreferred: boolean;
  isBlocked: boolean;
  validFrom: string | null;
  validTo: string | null;
  leadTimeDays: number | null;
  minOrderQuantity: number | null;
  orderMultiple: number | null;
  unitPrice: CurrencyAmountDto | null;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
  hasScheme: boolean;

  // Copies one site's terms onto a DTO
  static assign<T extends SupplierSourcingRuleTermsDto>(dto: T, row: SupplierSourcingRuleTermsRow): T {
    dto.supplierSourcingRuleId = row.supplierSourcingRuleId ?? null;
    dto.isPreferred = row.siteIsPreferred ?? false;
    dto.isBlocked = row.siteIsBlocked ?? false;
    dto.validFrom = row.siteValidFrom ?? null;
    dto.validTo = row.siteValidTo ?? null;
    dto.leadTimeDays = row.inForceLeadTimeDays;
    dto.minOrderQuantity = row.inForceMinOrderQuantity ?? null;
    dto.orderMultiple = row.inForceOrderMultiple;
    dto.unitPrice = row.currentCurrencyCode
      ? CurrencyAmountDto.from(row.currentUnitPrice, row.currentCurrencyCode)
      : null;
    dto.schemeBuyQty = row.currentSchemeBuyQty ?? null;
    dto.schemeFreeQty = row.currentSchemeFreeQty ?? null;
    dto.hasScheme = dto.schemeBuyQty != null && dto.schemeFreeQty != null;
    return dto;
  }
}
