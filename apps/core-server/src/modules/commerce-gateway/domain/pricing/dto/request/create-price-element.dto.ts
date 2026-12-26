import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { IsIn, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export const PRICE_ELEMENT_KINDS = ['PRICE', 'DISCOUNT', 'SURCHARGE', 'TAX'] as const;
export const PRICE_ELEMENT_SOURCES = ['RECORD', 'MRP', 'COST', 'TAX_RULES'] as const;
export const PRICE_CALCULATIONS = [
  'PERCENT',
  'AMOUNT_PER_UNIT',
  'FIXED_AMOUNT',
  'PERCENT_INCLUDED',
  'AMOUNT_PER_GROSS_WEIGHT',
  'AMOUNT_PER_NET_WEIGHT',
  'AMOUNT_PER_VOLUME',
] as const;
export const PRICE_SCALE_BASES = ['NONE', 'QUANTITY', 'VALUE', 'GROSS_WEIGHT', 'NET_WEIGHT', 'VOLUME'] as const;
export const PRICE_SCALE_TYPES = ['FROM', 'TO', 'GRADUATED'] as const;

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
    description:
      'Where its value comes from; only a price may use MRP or COST, only a tax TAX_RULES, the organization’s tax groups and their rates',
  })
  @IsIn(PRICE_ELEMENT_SOURCES)
  source: (typeof PRICE_ELEMENT_SOURCES)[number];

  @ApiProperty({
    enum: PRICE_CALCULATIONS,
    description:
      'A percent of other steps, an amount per unit, an amount per the weight the line has with its packaging (gross), without it (net) or per its volume, a fixed amount for the line whatever its quantity, or, for a tax only, a percent already included in the steps it is taken of; MRP and COST are amounts per unit, TAX_RULES a percent',
  })
  @IsIn(PRICE_CALCULATIONS)
  calculation: (typeof PRICE_CALCULATIONS)[number];

  @ApiProperty({
    enum: PRICE_SCALE_BASES,
    description:
      'Lets its price records hold scales, by QUANTITY of the line, by its GROSS_WEIGHT, NET_WEIGHT or VOLUME, or by VALUE of what the step is taken of; only for the RECORD source',
  })
  @IsIn(PRICE_SCALE_BASES)
  scaleBasis: (typeof PRICE_SCALE_BASES)[number];

  @ApiPropertyOptional({
    enum: PRICE_SCALE_TYPES,
    description:
      "How its records' scales are read: FROM a quantity, up TO a quantity, or GRADUATED (each stretch at its own rate). Left out, each record says so itself",
  })
  @IsOptional()
  @IsIn(PRICE_SCALE_TYPES)
  scaleType?: (typeof PRICE_SCALE_TYPES)[number];

  @ApiPropertyOptional({
    description: 'Search sequence its records are looked up with; required when the source is RECORD',
  })
  @IsOptional()
  @IsUUID('7')
  priceSearchSequenceId?: string;
}
