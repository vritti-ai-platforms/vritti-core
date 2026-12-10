import Decimal from '@vritti/api-sdk/decimal';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { SupplierQuotationPostingChangeKind } from '@/db/schema';
import type { SupplierQuotationPostingChangeRow } from '../../repositories/supplier-quotation-posting-changes.repository';

export class SupplierQuotationPostingChangeDto {
  id: string;
  kind: SupplierQuotationPostingChangeKind;
  inventoryItemName: string;
  uomSymbol: string;
  siteId: string | null;
  mrp: CurrencyAmountDto | null;
  previousSupplierItemCode: string | null;
  supplierItemCode: string | null;
  previousPrice: CurrencyAmountDto | null;
  price: CurrencyAmountDto | null;
  priceChangePercent: number | null;

  // Shapes what a quotation's posting wrote, created or changed, with the item and unit it's for
  static from(row: SupplierQuotationPostingChangeRow): SupplierQuotationPostingChangeDto {
    const dto = new SupplierQuotationPostingChangeDto();
    dto.id = row.id;
    dto.kind = row.kind;
    dto.inventoryItemName = row.inventoryItemName;
    dto.uomSymbol = row.uomSymbol;
    dto.siteId = row.siteId;
    dto.mrp =
      row.mrpAmount !== null && row.mrpCurrencyCode !== null
        ? CurrencyAmountDto.from(row.mrpAmount, row.mrpCurrencyCode)
        : null;
    dto.previousSupplierItemCode = row.previousSupplierItemCode;
    dto.supplierItemCode = row.supplierItemCode;
    dto.previousPrice =
      row.previousUnitPrice !== null && row.previousCurrencyCode !== null
        ? CurrencyAmountDto.from(row.previousUnitPrice, row.previousCurrencyCode)
        : null;
    dto.price =
      row.unitPrice !== null && row.currencyCode !== null
        ? CurrencyAmountDto.from(row.unitPrice, row.currencyCode)
        : null;
    dto.priceChangePercent = SupplierQuotationPostingChangeDto.priceChangePercent(row);
    return dto;
  }

  // How far the price moved from the one it replaced, in percent to one place; null without a replaced price in the
  // same currency to compare with
  private static priceChangePercent(row: SupplierQuotationPostingChangeRow): number | null {
    if (row.unitPrice === null || row.previousUnitPrice === null || row.previousUnitPrice === 0n) return null;
    if (row.currencyCode !== row.previousCurrencyCode) return null;
    const previous = new Decimal(row.previousUnitPrice.toString());
    const change = new Decimal(row.unitPrice.toString()).minus(previous);
    return change.div(previous).times(100).toDecimalPlaces(1).toNumber();
  }
}
