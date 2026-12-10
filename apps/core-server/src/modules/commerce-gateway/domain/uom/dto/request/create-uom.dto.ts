import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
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
import { MAX_UOM_QTY } from './max-uom-qty';

export class CreateUomDto {
  @ApiProperty({ description: 'Dimension UUID this UOM belongs to' })
  @IsUUID('7')
  dimensionId: string;

  @Trim({ nullify: false })
  @ApiProperty({ description: 'Unit name', example: 'Kilogram' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  name: string;

  @Trim({ nullify: false })
  @ApiProperty({ description: 'Unit symbol', example: 'kg' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(10)
  symbol: string;

  @ApiPropertyOptional({ description: 'Base unit ID (null = this is a base unit)' })
  @IsOptional()
  @IsUUID('7')
  baseUnitId?: string;

  @ApiPropertyOptional({
    description: 'Count of dimension base UOM units in the ratio. Example for 1 Box = 12 Each → baseUomQty=12.',
    default: 1,
    example: 12,
  })
  @IsOptional()
  @IsInt()
  @IsPositive()
  @Max(MAX_UOM_QTY)
  baseUomQty?: number;

  @ApiPropertyOptional({
    description: 'Count of this UOM in the ratio. Example for 1 Box = 12 Each → uomQty=1.',
    default: 1,
    example: 1,
  })
  @IsOptional()
  @IsInt()
  @IsPositive()
  @Max(MAX_UOM_QTY)
  uomQty?: number;

  @ApiProperty({ description: 'Whether this unit allows decimal quantities' })
  @IsBoolean()
  allowDecimal: boolean;
}
