import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNumber, IsOptional, IsPositive, Max, Min } from 'class-validator';

export class SealDeliveryPackageDto {
  @ApiProperty({ description: 'What the packed package weighs, in whole grams', example: 850 })
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  weightGrams: number;

  @ApiPropertyOptional({
    description:
      'Length in centimetres (cm), up to 3 decimals. Required with width and height for a package of a packaging type; all three or none for an item in its own packaging',
    type: Number,
    example: 30,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  length?: number;

  @ApiPropertyOptional({ description: 'Width in centimetres (cm), up to 3 decimals', type: Number, example: 20 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  width?: number;

  @ApiPropertyOptional({ description: 'Height in centimetres (cm), up to 3 decimals', type: Number, example: 10 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  height?: number;
}
