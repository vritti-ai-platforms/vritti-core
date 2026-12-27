import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsNumber, IsOptional, IsPositive, Max } from 'class-validator';

// One break of a delivery cost: from this quantity of its unit (a cost charged per quantity) or this goods value (any
// other), the cost charges this amount or this percentage instead
export class DeliveryCostScaleDto {
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  fromQuantity?: number;

  @IsOptional()
  @IsCurrency()
  fromValue?: CurrencyAmountDto;

  @IsOptional()
  @IsCurrency()
  amount?: CurrencyAmountDto;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @IsPositive()
  @Max(100)
  percent?: number;
}
