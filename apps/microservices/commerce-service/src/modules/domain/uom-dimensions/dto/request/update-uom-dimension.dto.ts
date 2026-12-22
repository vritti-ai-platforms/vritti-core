import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { MAX_UOM_QTY } from '@/db/schema';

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

  @IsOptional()
  @IsUUID('7')
  baseUnitId?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UomToBaseConversionDto)
  conversions?: UomToBaseConversionDto[];
}
