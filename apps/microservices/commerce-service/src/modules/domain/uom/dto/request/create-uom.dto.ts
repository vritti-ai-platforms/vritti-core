import { Trim } from '@vritti/api-sdk/decorators';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { MAX_UOM_DECIMALS, MAX_UOM_QTY } from '@/db/schema';

export class CreateUomDto {
  // The measure's key: a standard code, or an own measure's id; none for a packing unit
  @IsOptional()
  @IsString()
  @MaxLength(40)
  measure?: string;

  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  name: string;

  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(10)
  symbol: string;

  @IsOptional()
  @Matches(/^[A-Z0-9]{2,3}$/, { message: 'Two or three letters or numbers' })
  unCode?: string;

  // The packing unit a packing unit of a fixed size counts in; a measure's units are always sized in its main unit
  @IsOptional()
  @IsUUID('7')
  baseUnitId?: string;

  // `uomQty` of this unit = `baseUomQty` of the unit it is sized in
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

  @IsInt()
  @Min(0)
  @Max(MAX_UOM_DECIMALS)
  decimals: number;
}
