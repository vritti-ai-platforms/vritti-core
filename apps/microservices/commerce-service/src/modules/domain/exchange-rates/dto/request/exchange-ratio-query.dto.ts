import { IsCurrencyCode } from '@vritti/api-sdk/money';
import { IsDateString, IsIn } from 'class-validator';
import { type ExchangeRateUsage, ExchangeRateUsageValues } from '@/db/schema';

// Asks what one currency is worth in another on a day, for a kind of document
export class ExchangeRatioQueryDto {
  @IsIn(Object.values(ExchangeRateUsageValues))
  usage: ExchangeRateUsage;

  @IsCurrencyCode()
  fromCurrencyCode: string;

  @IsCurrencyCode()
  toCurrencyCode: string;

  @IsDateString()
  onDate: string;
}
