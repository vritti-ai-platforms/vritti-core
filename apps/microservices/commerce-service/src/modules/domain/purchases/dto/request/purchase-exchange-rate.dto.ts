import { IsCurrencyCode } from '@vritti/api-sdk/money';
import { IsNumber, IsOptional, IsPositive } from 'class-validator';

export class PurchaseExchangeRateDto {
  @IsCurrencyCode()
  currencyCode: string;

  @IsOptional()
  @IsCurrencyCode()
  toCurrencyCode?: string;

  @IsNumber({ maxDecimalPlaces: 6 })
  @IsPositive()
  rate: number;
}
