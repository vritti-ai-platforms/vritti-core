import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsNumber, IsPositive } from 'class-validator';

// One quantity break of a price: ordering at least this much of the supplier item's unit brings the unit price to this
export class PriceScaleDto {
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  fromQty: number;

  @IsCurrency()
  unitPrice: CurrencyAmountDto;
}
