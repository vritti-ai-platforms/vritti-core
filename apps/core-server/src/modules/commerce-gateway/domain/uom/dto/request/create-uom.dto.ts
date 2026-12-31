import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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
import { MAX_UOM_DECIMALS, MAX_UOM_QTY } from './max-uom-qty';

// What a unit is added as: one of the standard list, or the organization's own in a measure or among the packing units
export const NewUomKindValues = { STANDARD: 'STANDARD', MEASURE: 'MEASURE', PACKING: 'PACKING' } as const;
export type NewUomKind = (typeof NewUomKindValues)[keyof typeof NewUomKindValues];

export class CreateStandardUomDto {
  @ApiProperty({ description: 'A unit of the standard list', enum: [NewUomKindValues.STANDARD] })
  @Equals(NewUomKindValues.STANDARD)
  kind: typeof NewUomKindValues.STANDARD;

  @ApiProperty({ description: "The standard unit's code", example: 'KGM' })
  @IsString()
  @MaxLength(3)
  unCode: string;
}

export class CreateOwnUomFieldsDto {
  @ApiProperty({ description: 'Unit name', example: 'Maund' })
  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  name: string;

  @ApiProperty({ description: 'Unit symbol', example: 'md' })
  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(10)
  symbol: string;

  @ApiPropertyOptional({ description: 'Code of the unit on electronic documents, when it has one' })
  @IsOptional()
  @Matches(/^[A-Z0-9]{2,3}$/, { message: 'Two or three letters or numbers' })
  unCode?: string;

  @ApiProperty({ description: 'How many decimals a quantity in the unit may have, 0 to 3', example: 2 })
  @IsInt()
  @Min(0)
  @Max(MAX_UOM_DECIMALS)
  decimals: number;
}

export class CreateMeasureUomDto extends CreateOwnUomFieldsDto {
  @ApiProperty({ description: "The organization's own unit of a measure", enum: [NewUomKindValues.MEASURE] })
  @Equals(NewUomKindValues.MEASURE)
  kind: typeof NewUomKindValues.MEASURE;

  @ApiProperty({
    description: "The key of its measure: a standard measure's code or an own measure's id",
    example: 'WEIGHT',
  })
  @IsString()
  @MaxLength(40)
  measure: string;

  @ApiPropertyOptional({
    description:
      "uomQty of this unit are worth baseUomQty of the measure's main unit: 1 maund = 40 kg is 40. Left out for the first unit of an own measure",
    example: 40,
  })
  @IsOptional()
  @IsInt()
  @IsPositive()
  @Max(MAX_UOM_QTY)
  baseUomQty?: number;

  @ApiPropertyOptional({ description: 'The other side of the size: 1 maund = 40 kg is 1', example: 1 })
  @IsOptional()
  @IsInt()
  @IsPositive()
  @Max(MAX_UOM_QTY)
  uomQty?: number;
}

export class PackingUomSizeDto {
  @ApiProperty({ description: 'The packing unit it counts in', format: 'uuid' })
  @IsUUID('7')
  baseUnitId: string;

  @ApiProperty({
    description: 'uomQty of this unit are worth baseUomQty of the packing unit it counts in: 1 score = 20 pieces is 20',
    example: 20,
  })
  @IsInt()
  @IsPositive()
  @Max(MAX_UOM_QTY)
  baseUomQty: number;

  @ApiProperty({ description: 'The other side of the size: 1 score = 20 pieces is 1', example: 1 })
  @IsInt()
  @IsPositive()
  @Max(MAX_UOM_QTY)
  uomQty: number;
}

export class CreatePackingUomDto extends CreateOwnUomFieldsDto {
  @ApiProperty({ description: "The organization's own packing unit", enum: [NewUomKindValues.PACKING] })
  @Equals(NewUomKindValues.PACKING)
  kind: typeof NewUomKindValues.PACKING;

  @ApiPropertyOptional({
    description: 'Only when it holds the same number of another packing unit for every item',
    type: () => PackingUomSizeDto,
  })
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
