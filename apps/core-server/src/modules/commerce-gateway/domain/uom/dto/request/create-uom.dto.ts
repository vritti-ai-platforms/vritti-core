import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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
import { MAX_UOM_DECIMALS, MAX_UOM_QTY } from './max-uom-qty';

export class CreateUomDto {
  @ApiPropertyOptional({
    description:
      "The key of the measure the unit belongs to: a standard measure's code or an own measure's id. Leave it out for a packing unit",
    example: 'WEIGHT',
  })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  measure?: string;

  @Trim({ nullify: false })
  @ApiProperty({ description: 'Unit name', example: 'Quintal' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  name: string;

  @Trim({ nullify: false })
  @ApiProperty({ description: 'Unit symbol', example: 'qtl' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(10)
  symbol: string;

  @ApiPropertyOptional({ description: 'Code of the unit on electronic documents, when it has one', example: 'DTN' })
  @IsOptional()
  @Matches(/^[A-Z0-9]{2,3}$/, { message: 'Two or three letters or numbers' })
  unCode?: string;

  @ApiPropertyOptional({
    description:
      "The packing unit a packing unit of a fixed size counts in. A measure's units are always sized in its main unit",
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID('7')
  baseUnitId?: string;

  @ApiPropertyOptional({
    description: 'uomQty of this unit are worth baseUomQty of the unit it is sized in: 1 quintal = 100 kg is 100',
    example: 100,
  })
  @IsOptional()
  @IsInt()
  @IsPositive()
  @Max(MAX_UOM_QTY)
  baseUomQty?: number;

  @ApiPropertyOptional({ description: 'The other side of the size: 1 quintal = 100 kg is 1', example: 1 })
  @IsOptional()
  @IsInt()
  @IsPositive()
  @Max(MAX_UOM_QTY)
  uomQty?: number;

  @ApiProperty({
    description: 'How many decimals a quantity in the unit may have',
    minimum: 0,
    maximum: MAX_UOM_DECIMALS,
    example: 3,
  })
  @IsInt()
  @Min(0)
  @Max(MAX_UOM_DECIMALS)
  decimals: number;
}
