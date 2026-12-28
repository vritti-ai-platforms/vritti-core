import { CurrencyAmountDto } from '@vritti/api-sdk/money';

// A price agreed for what the goods hold, as it is shown: 800 for a kilogram of fat
export class ContentPriceViewDto {
  unitPrice: CurrencyAmountDto;
  uomSymbol: string;

  // The content price of a row in its currency, null for a price of the goods themselves
  static from(
    row: { contentUnitPrice: bigint | null; contentUomSymbol: string | null },
    currencyCode: string,
  ): ContentPriceViewDto | null {
    if (row.contentUnitPrice === null || row.contentUomSymbol === null) return null;
    const dto = new ContentPriceViewDto();
    dto.unitPrice = CurrencyAmountDto.from(row.contentUnitPrice, currencyCode);
    dto.uomSymbol = row.contentUomSymbol;
    return dto;
  }
}
