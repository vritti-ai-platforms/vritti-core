import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { ValuationRunItemRow } from '../../repositories/valuation-run-items.repository';

export class ValuationRunItemDto {
  id: string;
  inventoryItemId: string;
  inventoryItemName: string;
  inventoryItemSku: string | null;
  uomSymbol: string;
  onHand: number;
  bookValue: CurrencyAmountDto;
  runValue: CurrencyAmountDto;
  difference: CurrencyAmountDto;
  // Stock on hand no receipt on record covers, which a first in, first out run values at the valuation price
  uncoveredQuantity: number;

  static from(row: ValuationRunItemRow, currencyCode: string): ValuationRunItemDto {
    const dto = new ValuationRunItemDto();
    dto.id = row.id;
    dto.inventoryItemId = row.inventoryItemId;
    dto.inventoryItemName = row.inventoryItemName;
    dto.inventoryItemSku = row.inventoryItemSku;
    dto.uomSymbol = row.uomSymbol;
    dto.onHand = row.onHand;
    dto.bookValue = CurrencyAmountDto.from(row.bookValue, currencyCode);
    dto.runValue = CurrencyAmountDto.from(row.runValue, currencyCode);
    dto.difference = CurrencyAmountDto.from(row.runValue - row.bookValue, currencyCode);
    dto.uncoveredQuantity = row.uncoveredQuantity;
    return dto;
  }
}
