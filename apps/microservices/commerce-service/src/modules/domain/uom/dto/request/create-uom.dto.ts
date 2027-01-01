import { Trim } from '@vritti/api-sdk/decorators';
import { Type } from 'class-transformer';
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
  ValidateNested,
} from 'class-validator';
import { MAX_UOM_DECIMALS, MAX_UOM_QTY } from '@/db/schema';

// A unit of the standard list
export class CreateUomFromListDto {
  @IsString()
  @MaxLength(3)
  unCode: string;
}

// What every unit of the organization's own is named and counted by
export class OwnUomDto {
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

  @IsInt()
  @Min(0)
  @Max(MAX_UOM_DECIMALS)
  decimals: number;
}

export class CreateUomInMeasureDto extends OwnUomDto {
  // The measure's key: a standard code, or an own measure's id
  @IsString()
  @MaxLength(40)
  measure: string;

  // `uomQty` of this unit = `baseUomQty` of the measure's main unit; none when it becomes that unit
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
}

export class PackingUomSizeDto {
  @IsUUID('7')
  baseUnitId: string;

  // `uomQty` of this unit = `baseUomQty` of the packing unit it counts in
  @IsInt()
  @IsPositive()
  @Max(MAX_UOM_QTY)
  baseUomQty: number;

  @IsInt()
  @IsPositive()
  @Max(MAX_UOM_QTY)
  uomQty: number;
}

export class CreatePackingUomDto extends OwnUomDto {
  // Only when it holds the same number of another packing unit for every item
  @IsOptional()
  @ValidateNested()
  @Type(() => PackingUomSizeDto)
  size?: PackingUomSizeDto;
}
