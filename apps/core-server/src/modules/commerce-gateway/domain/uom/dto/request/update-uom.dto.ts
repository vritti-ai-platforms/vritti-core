import { ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsPositive, IsString, Max, MaxLength } from 'class-validator';
import { MAX_UOM_QTY } from './max-uom-qty';

export class UpdateUomDto {
  @Trim({ nullify: false })
  @ApiPropertyOptional({ description: 'Updated unit name' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  name?: string;

  @Trim({ nullify: false })
  @ApiPropertyOptional({ description: 'Updated unit symbol' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(10)
  symbol?: string;

  @ApiPropertyOptional({
    description: "Updated count of the base unit in a derived unit's ratio; refused once anything uses the unit",
  })
  @IsOptional()
  @IsInt()
  @IsPositive()
  @Max(MAX_UOM_QTY)
  baseUomQty?: number;

  @ApiPropertyOptional({ description: 'Updated count of this UOM in the ratio' })
  @IsOptional()
  @IsInt()
  @IsPositive()
  @Max(MAX_UOM_QTY)
  uomQty?: number;

  @ApiPropertyOptional({ description: 'Whether this unit allows decimal quantities' })
  @IsOptional()
  @IsBoolean()
  allowDecimal?: boolean;
}
