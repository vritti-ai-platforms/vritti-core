import { Trim } from '@vritti/api-sdk/decorators';
import { IsCurrencyCode } from '@vritti/api-sdk/money';
import { Type } from 'class-transformer';
import { IsBoolean, IsDateString, IsOptional, IsString, IsUUID, Matches, ValidateNested } from 'class-validator';
import { ExchangeRatioDto } from '@/db/schema';

export class CreatePurchaseOrderDto {
  @IsUUID('7')
  supplierId: string;

  @IsOptional()
  @IsCurrencyCode()
  currencyCode?: string;

  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'orderDate must be YYYY-MM-DD' })
  orderDate: string;

  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'taxDate must be YYYY-MM-DD' })
  taxDate: string;

  @Trim()
  @IsOptional()
  @IsString()
  notes?: string | null;

  @ValidateNested()
  @Type(() => ExchangeRatioDto)
  exchangeRate: ExchangeRatioDto;

  @IsOptional()
  @IsBoolean()
  exchangeRateFixed?: boolean;
}
