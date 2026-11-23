import { IsCurrencyCode } from '@vritti/api-sdk/money';
import { IsNumber, IsPositive } from 'class-validator';

export class PurchaseExchangeRateDto {
  @IsCurrencyCode()
  currencyCode: string;

  @IsNumber({ maxDecimalPlaces: 6 })
  @IsPositive()
  rate: number;
}
