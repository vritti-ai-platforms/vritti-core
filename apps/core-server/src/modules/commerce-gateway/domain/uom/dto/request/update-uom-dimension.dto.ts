import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsInt, IsOptional, IsPositive, IsUUID, Max, ValidateNested } from 'class-validator';
import { CreateUomDimensionDto } from './create-uom-dimension.dto';
import { MAX_UOM_QTY } from './max-uom-qty';

export class UomToBaseConversionDto {
  @ApiProperty({ description: 'A base unit of the dimension that is to derive from the picked one', format: 'uuid' })
  @IsUUID('7')
  uomId: string;

  @ApiProperty({ description: 'How many of this unit equal baseUomQty of the picked base unit', example: 1000 })
  @IsInt()
  @IsPositive()
  @Max(MAX_UOM_QTY)
  uomQty: number;

  @ApiProperty({ description: 'How many of the picked base unit equal uomQty of this unit', example: 1 })
  @IsInt()
  @IsPositive()
  @Max(MAX_UOM_QTY)
  baseUomQty: number;
}

export class UpdateUomDimensionDto extends PartialType(CreateUomDimensionDto) {
  @ApiPropertyOptional({
    description:
      'With isPhysical turning on while the dimension has several base units: the one the others are to derive from',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID('7')
  baseUnitId?: string;

  @ApiPropertyOptional({
    description:
      'With baseUnitId: the size of every other base unit in the picked one; each then derives from it, the units derived from it following',
    type: [UomToBaseConversionDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UomToBaseConversionDto)
  conversions?: UomToBaseConversionDto[];
}
