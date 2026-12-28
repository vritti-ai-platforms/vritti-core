import { ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsInt, IsNotEmpty, IsOptional, IsPositive, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import { MAX_UOM_DECIMALS, MAX_UOM_QTY } from './max-uom-qty';

export class UpdateUomDto {
  @Trim({ nullify: false })
  @ApiPropertyOptional({ description: 'New name; a standard unit keeps its own' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  name?: string;

  @Trim({ nullify: false })
  @ApiPropertyOptional({ description: 'New symbol; a standard unit keeps its own' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(10)
  symbol?: string;

  @ApiPropertyOptional({
    description: 'Code of the unit on electronic documents; null clears it',
    nullable: true,
    type: String,
  })
  @IsOptional()
  @Matches(/^[A-Z0-9]{2,3}$/, { message: 'Two or three letters or numbers' })
  unCode?: string | null;

  @ApiPropertyOptional({ description: 'New size against the unit it is sized in; refused once anything uses the unit' })
  @IsOptional()
  @IsInt()
  @IsPositive()
  @Max(MAX_UOM_QTY)
  baseUomQty?: number;

  @ApiPropertyOptional({ description: 'The other side of the new size' })
  @IsOptional()
  @IsInt()
  @IsPositive()
  @Max(MAX_UOM_QTY)
  uomQty?: number;

  @ApiPropertyOptional({
    description: 'How many decimals a quantity may have; lowering is refused while recorded quantities need more',
    minimum: 0,
    maximum: MAX_UOM_DECIMALS,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_UOM_DECIMALS)
  decimals?: number;
}
