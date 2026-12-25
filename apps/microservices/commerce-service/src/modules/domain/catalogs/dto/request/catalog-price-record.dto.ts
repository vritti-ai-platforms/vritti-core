import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsDateString, IsNumber, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class CreateCatalogPriceRecordDto {
  @IsUUID('7')
  catalogId: string;

  @IsUUID('7')
  priceElementId: string;

  @IsOptional()
  @IsUUID('7')
  partyId?: string;

  @IsOptional()
  @IsUUID('7')
  siteId?: string;

  @IsOptional()
  @IsUUID('7')
  priceListId?: string;

  @IsOptional()
  @IsUUID('7')
  offeringVariantId?: string;

  @IsOptional()
  @IsUUID('7')
  categoryId?: string;

  @IsOptional()
  @IsCurrency()
  amount?: CurrencyAmountDto;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0.0001)
  @Max(1000)
  percent?: number;

  @IsDateString({ strict: true })
  validFrom: string;

  @IsOptional()
  @IsDateString({ strict: true })
  validTo?: string;
}

export class UpdateCatalogPriceRecordDto {
  @IsUUID('7')
  id: string;

  @IsOptional()
  @IsCurrency()
  amount?: CurrencyAmountDto;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0.0001)
  @Max(1000)
  percent?: number;

  @IsDateString({ strict: true })
  validFrom: string;

  @IsOptional()
  @IsDateString({ strict: true })
  validTo?: string;
}
