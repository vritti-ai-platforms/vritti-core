import { IsCurrencyCode } from '@vritti/api-sdk/money';
import { Type } from 'class-transformer';
import { IsUUID, ValidateNested } from 'class-validator';
import { ExchangeRatioDto } from '@/db/schema';

export class SetPurchaseOrderConversionRateDto {
  @IsUUID('7')
  id: string;

  // One of the supplier's currencies other than the PO's
  @IsCurrencyCode()
  currencyCode: string;

  // 1 unit of currencyCode in the PO currency
  @ValidateNested()
  @Type(() => ExchangeRatioDto)
  rate: ExchangeRatioDto;
}
