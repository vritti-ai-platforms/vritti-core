import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { IsIn, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export const PRICE_ELEMENT_KINDS = ['PRICE', 'DISCOUNT', 'SURCHARGE'] as const;
export const PRICE_ELEMENT_SOURCES = ['RECORD', 'MRP', 'COST'] as const;
export const PRICE_CALCULATIONS = ['PERCENT', 'AMOUNT_PER_UNIT'] as const;

export class CreatePriceElementDto {
  @Trim({ nullify: false })
  @ApiProperty({ description: 'Unique code within the organization', example: 'trade-discount' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  @IsCode()
  code: string;

  @Trim({ nullify: false })
  @ApiProperty({ description: 'Name', example: 'Trade discount' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @ApiProperty({ enum: PRICE_ELEMENT_KINDS })
  @IsIn(PRICE_ELEMENT_KINDS)
  kind: (typeof PRICE_ELEMENT_KINDS)[number];

  @ApiProperty({
    enum: PRICE_ELEMENT_SOURCES,
    description: 'Where its value comes from; only a price may use MRP or COST',
  })
  @IsIn(PRICE_ELEMENT_SOURCES)
  source: (typeof PRICE_ELEMENT_SOURCES)[number];

  @ApiProperty({ enum: PRICE_CALCULATIONS, description: 'A price is always an amount per unit' })
  @IsIn(PRICE_CALCULATIONS)
  calculation: (typeof PRICE_CALCULATIONS)[number];

  @ApiPropertyOptional({
    description: 'Search sequence its records are looked up with; required when the source is RECORD',
  })
  @IsOptional()
  @IsUUID('7')
  priceSearchSequenceId?: string;
}
