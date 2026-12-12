import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { PurchasingDataRow } from '../../repositories/supplier-items.repository';

export const PurchasingDataScopeValues = {
  SITE: 'SITE',
  PURCHASING_ORG: 'PURCHASING_ORG',
  ORG: 'ORG',
} as const;
export type PurchasingDataScope = (typeof PurchasingDataScopeValues)[keyof typeof PurchasingDataScopeValues];

export const PurchasingDataSetHereValues = {
  YES: 'YES',
  NO: 'NO',
} as const;

export class SupplierItemPurchasingDataRowDto {
  supplierItemId: string;
  supplierId: string;
  supplierName: string;
  supplierCode: string;
  inventoryItemId: string;
  inventoryItemName: string;
  uomSymbol: string;
  supplierItemCode: string | null;
  // The site the row lists the item at
  siteId: string;
  // The price in force today in the purchasing org at the site: the site's own, else the one for all its sites
  unitPrice: CurrencyAmountDto | null;
  leadTimeDays: number | null;
  leadTimeScope: PurchasingDataScope;
  minOrderQuantity: number | null;
  minOrderScope: PurchasingDataScope;
  // What each value falls back to when the site sets none, and the scope that comes from
  fallbackLeadTimeDays: number | null;
  fallbackMinOrderQuantity: number | null;
  fallbackLeadTimeScope: PurchasingDataScope;
  fallbackMinOrderScope: PurchasingDataScope;
  hasOwnValues: boolean;

  // One of the supplier's items at one site with the lead time and minimum order in force there, the scope each comes
  // from and what each falls back to
  static fromRow(row: PurchasingDataRow): SupplierItemPurchasingDataRowDto {
    const dto = new SupplierItemPurchasingDataRowDto();
    dto.supplierItemId = row.supplierItemId;
    dto.supplierId = row.supplierId;
    dto.supplierName = row.supplierName;
    dto.supplierCode = row.supplierCode;
    dto.inventoryItemId = row.inventoryItemId;
    dto.inventoryItemName = row.inventoryItemName;
    dto.uomSymbol = row.uomSymbol;
    dto.supplierItemCode = row.supplierItemCode;
    dto.siteId = row.siteId;
    dto.unitPrice = row.currencyCode ? CurrencyAmountDto.from(row.unitPrice, row.currencyCode) : null;
    dto.leadTimeDays = row.leadTimeDays;
    dto.leadTimeScope = row.leadTimeScope;
    dto.minOrderQuantity = row.minOrderQuantity;
    dto.minOrderScope = row.minOrderScope;
    dto.fallbackLeadTimeDays = row.fallbackLeadTimeDays;
    dto.fallbackMinOrderQuantity = row.fallbackMinOrderQuantity;
    dto.fallbackLeadTimeScope = row.fallbackLeadTimeScope;
    dto.fallbackMinOrderScope = row.fallbackMinOrderScope;
    dto.hasOwnValues = row.hasOwnValues;
    return dto;
  }
}
