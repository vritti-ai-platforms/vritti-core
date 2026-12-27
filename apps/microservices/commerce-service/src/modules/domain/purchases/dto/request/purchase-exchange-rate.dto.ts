import { IsCurrencyCode } from '@vritti/api-sdk/money';
import { Type } from 'class-transformer';
import { IsOptional, ValidateNested } from 'class-validator';
import { ExchangeRatioDto } from '@/db/schema';

export class PurchaseExchangeRateDto {
  @IsCurrencyCode()
  currencyCode: string;

  @IsOptional()
  @IsCurrencyCode()
  toCurrencyCode?: string;

  @ValidateNested()
  @Type(() => ExchangeRatioDto)
  rate: ExchangeRatioDto;
}
