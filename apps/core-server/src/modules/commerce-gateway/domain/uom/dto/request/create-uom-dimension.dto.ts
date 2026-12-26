import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsIn, IsNumber, IsOptional, IsPositive, IsString, MaxLength, MinLength } from 'class-validator';

export const UOM_MEASURES = ['WEIGHT', 'VOLUME'] as const;

export class CreateUomDimensionDto {
  @Trim({ nullify: false })
  @ApiProperty({ description: 'Unique code — a single lowercase word (hyphens allowed)', example: 'mass' })
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  @IsCode()
  code: string;

  @Trim({ nullify: false })
  @ApiProperty({ description: 'Display name', example: 'Mass' })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  @Trim()
  @ApiPropertyOptional({ description: 'Optional description' })
  @IsOptional()
  @IsString()
  description?: string | null;

  @ApiPropertyOptional({
    description:
      'Whether the dimension is a physical measure (weight, volume, length): it then has one base unit, every other unit deriving from it, and stays physical',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  isPhysical?: boolean;

  @ApiPropertyOptional({
    enum: UOM_MEASURES,
    description:
      'Says the dimension holds the organization’s weights or its volumes, so prices can be per a weight or a volume in its units; only for a physical dimension, one of each in the organization, sent with measureBaseSize; null clears it',
    nullable: true,
  })
  @IsOptional()
  @IsIn(UOM_MEASURES)
  measure?: (typeof UOM_MEASURES)[number] | null;

  @ApiPropertyOptional({
    description:
      'How many grams (for weights) or millilitres (for volumes) one of the dimension’s base unit comes to, with up to 6 decimals; sent with measure',
    example: 1000,
    type: Number,
    nullable: true,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 6 })
  @IsPositive()
  measureBaseSize?: number | null;
}
