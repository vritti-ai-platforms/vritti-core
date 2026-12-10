import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Max,
  MaxLength,
} from 'class-validator';
import { MAX_UOM_QTY } from '@/db/schema';

export class CreateUomDto {
  @IsUUID('7')
  dimensionId: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  name: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(10)
  symbol: string;

  @IsOptional()
  @IsUUID('7')
  baseUnitId?: string;

  // Integer pair: `uomQty` units of THIS UOM = `baseUomQty` units of the dimension base UOM.
  @IsOptional()
  @IsInt()
  @IsPositive()
  @Max(MAX_UOM_QTY)
  baseUomQty?: number;

  @IsOptional()
  @IsInt()
  @IsPositive()
  @Max(MAX_UOM_QTY)
  uomQty?: number;

  @IsBoolean()
  allowDecimal: boolean;
}
