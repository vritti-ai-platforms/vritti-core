import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  IsPositive,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

import { type PriceScaleType, PriceScaleTypeValues } from '@/db/schema';

export const MAX_PRICE_RECORD_SCALES = 20;

export class PriceRecordScaleDto {
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  @Max(999999999.999)
  scaleQuantity?: number;

  @IsOptional()
  @IsCurrency()
  scaleValue?: CurrencyAmountDto;

  @IsOptional()
  @IsCurrency()
  amount?: CurrencyAmountDto;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0.0001)
  @Max(1000)
  percent?: number;
}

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
  @IsUUID('7')
  taxClassId?: string;

  @IsOptional()
  @IsCurrency()
  amount?: CurrencyAmountDto;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0.0001)
  @Max(1000)
  percent?: number;

  @IsOptional()
  @IsUUID('7')
  uomId?: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  @Max(999999999.999)
  perQuantity?: number;

  @IsOptional()
  @IsUUID('7')
  scaleUomId?: string;

  @IsOptional()
  @IsIn(Object.values(PriceScaleTypeValues))
  scaleType?: PriceScaleType;

  @IsDateString({ strict: true })
  validFrom: string;

  @IsOptional()
  @IsDateString({ strict: true })
  validTo?: string;

  @IsArray()
  @ArrayMaxSize(MAX_PRICE_RECORD_SCALES)
  @ValidateNested({ each: true })
  @Type(() => PriceRecordScaleDto)
  scales: PriceRecordScaleDto[];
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

  @IsOptional()
  @IsUUID('7')
  uomId?: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  @Max(999999999.999)
  perQuantity?: number;

  @IsOptional()
  @IsUUID('7')
  scaleUomId?: string;

  @IsOptional()
  @IsIn(Object.values(PriceScaleTypeValues))
  scaleType?: PriceScaleType;

  @IsDateString({ strict: true })
  validFrom: string;

  @IsOptional()
  @IsDateString({ strict: true })
  validTo?: string;

  @IsArray()
  @ArrayMaxSize(MAX_PRICE_RECORD_SCALES)
  @ValidateNested({ each: true })
  @Type(() => PriceRecordScaleDto)
  scales: PriceRecordScaleDto[];
}
