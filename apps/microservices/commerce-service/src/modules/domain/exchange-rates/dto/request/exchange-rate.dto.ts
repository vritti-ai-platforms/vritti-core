import { IsCurrencyCode } from '@vritti/api-sdk/money';
import { IsDateString, IsInt, IsPositive, IsUUID, Max } from 'class-validator';
import { MAX_EXCHANGE_UNITS } from '@/db/schema';

// A rate of a type from a day on: `fromUnits` of one currency are worth `toUnits` of the other
export class CreateExchangeRateDto {
  @IsUUID('7')
  rateTypeId: string;

  @IsCurrencyCode()
  fromCurrencyCode: string;

  @IsCurrencyCode()
  toCurrencyCode: string;

  @IsInt()
  @IsPositive()
  @Max(MAX_EXCHANGE_UNITS)
  fromUnits: number;

  @IsInt()
  @IsPositive()
  @Max(MAX_EXCHANGE_UNITS)
  toUnits: number;

  @IsDateString()
  validFrom: string;
}

// Corrects what a rate says; its type, currencies and first day stay
export class UpdateExchangeRateDto {
  @IsUUID('7')
  id: string;

  @IsInt()
  @IsPositive()
  @Max(MAX_EXCHANGE_UNITS)
  fromUnits: number;

  @IsInt()
  @IsPositive()
  @Max(MAX_EXCHANGE_UNITS)
  toUnits: number;
}

// The rate type each kind of document converts at
export class UpdateExchangeRateSettingsDto {
  @IsUUID('7')
  purchasingRateTypeId: string;

  @IsUUID('7')
  salesRateTypeId: string;

  @IsUUID('7')
  invoiceRateTypeId: string;

  @IsUUID('7')
  customsRateTypeId: string;
}
