import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { PRICE_SCALE_BASES, PRICE_SCALE_TYPES } from './create-price-element.dto';

export class UpdatePriceElementDto {
  @Trim({ nullify: false })
  @ApiProperty({ description: 'Name', example: 'Trade discount' })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name: string;

  @ApiProperty({
    enum: PRICE_SCALE_BASES,
    description: 'Switched back to NONE only once none of its price records holds scales',
  })
  @IsIn(PRICE_SCALE_BASES)
  scaleBasis: (typeof PRICE_SCALE_BASES)[number];

  @ApiPropertyOptional({ enum: PRICE_SCALE_TYPES, description: 'Left out, each record says so itself' })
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
