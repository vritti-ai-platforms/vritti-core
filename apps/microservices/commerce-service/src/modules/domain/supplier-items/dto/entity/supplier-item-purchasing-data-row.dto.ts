import Decimal from '@vritti/api-sdk/decimal';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { PurchasingDataDelivery, PurchasingDataRow } from '../../repositories/supplier-items.repository';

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

// Primary units in one of an item's units; undefined when the item can't convert the unit
export type ItemUnitFactor = (inventoryItemId: string, uomId: string) => Decimal | undefined;

export class SupplierItemPurchasingDataRowDto {
  supplierItemId: string;
  supplierId: string;
  supplierName: string;
  supplierCode: string;
  inventoryItemId: string;
  inventoryItemName: string;
  uomId: string;
  uomSymbol: string;
  uomDecimals: number;
  // The item's display unit, and the price in force in it; the same as unitPrice when the supplier sells in that unit
  displayUomId: string;
  displayUomSymbol: string;
  displayUnitPrice: CurrencyAmountDto | null;
  supplierItemCode: string | null;
  // What the supplier calls the item; null when it has not named it
  supplierItemName: string | null;
  // The site the row lists the item at
  siteId: string;
  // The price in force today in the purchasing org at the site: the site's own, else the one for all its sites
  unitPrice: CurrencyAmountDto | null;
  leadTimeDays: number | null;
  leadTimeScope: PurchasingDataScope;
  minOrderQuantity: number | null;
  minOrderScope: PurchasingDataScope;
  // The step the supplier sells in; no organization default
  orderMultiple: number | null;
  orderMultipleScope: PurchasingDataScope;
  // What each value falls back to when the site sets none, and the scope that comes from
  fallbackLeadTimeDays: number | null;
  fallbackMinOrderQuantity: number | null;
  fallbackLeadTimeScope: PurchasingDataScope;
  fallbackMinOrderScope: PurchasingDataScope;
  fallbackOrderMultiple: number | null;
  fallbackOrderMultipleScope: PurchasingDataScope;
  // How far a delivery may stray from what is ordered, as set at the site and for every site; null where nothing is
  ownDelivery: PurchasingDataDelivery | null;
  fallbackDelivery: PurchasingDataDelivery | null;
  hasOwnValues: boolean;

  // One of the supplier's items at one site with the lead time, minimum order and order multiple in force there, the scope each comes
  // from and what each falls back to, and its price also per the item's display unit
  static fromRow(row: PurchasingDataRow, unitFactor: ItemUnitFactor): SupplierItemPurchasingDataRowDto {
    const dto = new SupplierItemPurchasingDataRowDto();
    dto.supplierItemId = row.supplierItemId;
    dto.supplierId = row.supplierId;
    dto.supplierName = row.supplierName;
    dto.supplierCode = row.supplierCode;
    dto.inventoryItemId = row.inventoryItemId;
    dto.inventoryItemName = row.inventoryItemName;
    dto.uomId = row.uomId;
    dto.uomSymbol = row.uomSymbol;
    dto.uomDecimals = row.uomDecimals;
    dto.displayUomId = row.displayUomId;
    dto.displayUomSymbol = row.displayUomSymbol;
    dto.supplierItemCode = row.supplierItemCode;
    dto.supplierItemName = row.supplierItemName;
    dto.siteId = row.siteId;
    dto.unitPrice = row.currencyCode ? CurrencyAmountDto.from(row.unitPrice, row.currencyCode) : null;
    dto.displayUnitPrice = SupplierItemPurchasingDataRowDto.displayUnitPrice(row, unitFactor);
    dto.leadTimeDays = row.leadTimeDays;
    dto.leadTimeScope = row.leadTimeScope;
    dto.minOrderQuantity = row.minOrderQuantity;
    dto.minOrderScope = row.minOrderScope;
    dto.orderMultiple = row.orderMultiple;
    dto.orderMultipleScope = row.orderMultipleScope;
    dto.fallbackLeadTimeDays = row.fallbackLeadTimeDays;
    dto.fallbackMinOrderQuantity = row.fallbackMinOrderQuantity;
    dto.fallbackLeadTimeScope = row.fallbackLeadTimeScope;
    dto.fallbackMinOrderScope = row.fallbackMinOrderScope;
    dto.fallbackOrderMultiple = row.fallbackOrderMultiple;
    dto.fallbackOrderMultipleScope = row.fallbackOrderMultipleScope;
    dto.ownDelivery = row.ownDelivery;
    dto.fallbackDelivery = row.fallbackDelivery;
    dto.hasOwnValues = row.hasOwnValues;
    return dto;
  }

  // The price per display unit: the price per supplier unit times display units' worth of it in primary units over the
  // supplier unit's; null without a price or a conversion for either unit
  private static displayUnitPrice(row: PurchasingDataRow, unitFactor: ItemUnitFactor): CurrencyAmountDto | null {
    if (row.unitPrice === null || row.currencyCode === null) return null;
    if (row.displayUomId === row.uomId) return CurrencyAmountDto.from(row.unitPrice, row.currencyCode);
    const perUnit = unitFactor(row.inventoryItemId, row.uomId);
    const perDisplayUnit = unitFactor(row.inventoryItemId, row.displayUomId);
    if (!perUnit || !perDisplayUnit) return null;
    const price = new Decimal(row.unitPrice.toString()).times(perDisplayUnit).dividedBy(perUnit);
    return CurrencyAmountDto.from(BigInt(price.toFixed(0)), row.currencyCode);
  }
}
