import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import {
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Max,
  MaxLength,
  MinLength,
} from 'class-validator';
import { type UomMeasure, uomMeasureEnum } from '@/db/schema';

export const MAX_MEASURE_BASE_SIZE = 999_999_999_999;

export class CreateUomDimensionDto {
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  @IsCode()
  code: string;

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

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
}
