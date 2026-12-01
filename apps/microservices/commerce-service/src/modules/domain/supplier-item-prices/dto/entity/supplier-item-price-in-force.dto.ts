import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { PriceInForceRow } from '../../repositories/supplier-item-prices.repository';

export class SupplierItemPriceInForceDto {
  unitPrice: CurrencyAmountDto;
  uomId: string;
  uomSymbol: string;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;

  // Maps a price in force to the DTO
  static from(row: PriceInForceRow): SupplierItemPriceInForceDto {
    const dto = new SupplierItemPriceInForceDto();
    dto.unitPrice = CurrencyAmountDto.from(row.unitPrice, row.currencyCode);
    dto.uomId = row.uomId;
    dto.uomSymbol = row.uomSymbol;
    dto.schemeBuyQty = row.schemeBuyQty ?? null;
    dto.schemeFreeQty = row.schemeFreeQty ?? null;
    return dto;
  }
}
