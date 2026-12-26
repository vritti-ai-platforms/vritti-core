import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { MAX_UOM_QTY, type UomMeasure, uomMeasureEnum } from '@/db/schema';
import { MAX_MEASURE_BASE_SIZE } from './create-uom-dimension.dto';

export class UomToBaseConversionDto {
  @IsUUID('7')
  uomId: string;

  @IsInt()
  @IsPositive()
  @Max(MAX_UOM_QTY)
  uomQty: number;

  @IsInt()
  @IsPositive()
  @Max(MAX_UOM_QTY)
  baseUomQty: number;
}

export class UpdateUomDimensionDto {
  @IsUUID('7')
  id: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  @IsCode()
  code?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @Trim()
  @IsString()
  description?: string | null;

  @IsOptional()
  @IsBoolean()
  isPhysical?: boolean;

  // What its units measure, for a physical dimension of weights or volumes; null for any other
  @IsOptional()
  @IsIn(uomMeasureEnum.enumValues)
  measure?: UomMeasure | null;

  // How many grams, or millilitres, one of its base unit comes to; given with a measure and only then
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 6 }, { message: 'Up to 6 decimal places' })
  @IsPositive()
  @Max(MAX_MEASURE_BASE_SIZE)
  measureBaseSize?: number | null;

  @IsOptional()
  @IsUUID('7')
  baseUnitId?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UomToBaseConversionDto)
  conversions?: UomToBaseConversionDto[];
}
