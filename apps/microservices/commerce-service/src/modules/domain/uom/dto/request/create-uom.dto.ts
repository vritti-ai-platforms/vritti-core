import { Trim } from '@vritti/api-sdk/decorators';
import { Type } from 'class-transformer';
import {
  Equals,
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

// What a unit is added as: one of the standard list, or the organization's own in a measure or among the packing units
export const NewUomKindValues = { STANDARD: 'STANDARD', MEASURE: 'MEASURE', PACKING: 'PACKING' } as const;
export type NewUomKind = (typeof NewUomKindValues)[keyof typeof NewUomKindValues];

export class CreateStandardUomDto {
  @Equals(NewUomKindValues.STANDARD)
  kind: typeof NewUomKindValues.STANDARD;

  @IsString()
  @MaxLength(3)
  unCode: string;
}

export class CreateOwnUomFieldsDto {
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

export class CreateMeasureUomDto extends CreateOwnUomFieldsDto {
  @Equals(NewUomKindValues.MEASURE)
  kind: typeof NewUomKindValues.MEASURE;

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

export class CreatePackingUomDto extends CreateOwnUomFieldsDto {
  @Equals(NewUomKindValues.PACKING)
  kind: typeof NewUomKindValues.PACKING;

  // Only when it holds the same number of another packing unit for every item
  @IsOptional()
  @ValidateNested()
  @Type(() => PackingUomSizeDto)
  size?: PackingUomSizeDto;
}

export type CreateOwnUomDto = CreateMeasureUomDto | CreatePackingUomDto;
export type CreateUomDto = CreateStandardUomDto | CreateOwnUomDto;

export const CREATE_UOM_DTOS = {
  [NewUomKindValues.STANDARD]: CreateStandardUomDto,
  [NewUomKindValues.MEASURE]: CreateMeasureUomDto,
  [NewUomKindValues.PACKING]: CreatePackingUomDto,
} as const;
