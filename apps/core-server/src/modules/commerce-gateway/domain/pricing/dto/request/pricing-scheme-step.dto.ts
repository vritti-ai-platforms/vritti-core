import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';

export const PRICING_SCHEME_STEP_KINDS = ['ELEMENT', 'SUBTOTAL'] as const;

export class PricingSchemeStepDto {
  @ApiProperty({ example: 10 })
  @IsInt()
  @Min(1)
  @Max(9990)
  stepNumber: number;

  @ApiProperty({ enum: PRICING_SCHEME_STEP_KINDS })
  @IsIn(PRICING_SCHEME_STEP_KINDS)
  kind: (typeof PRICING_SCHEME_STEP_KINDS)[number];

  @ApiPropertyOptional({ description: 'The price element an ELEMENT step applies' })
  @IsOptional()
  @IsUUID('7')
  priceElementId?: string;

  @ApiPropertyOptional({ description: 'The label of a SUBTOTAL step', example: 'Net price' })
  @IsOptional()
  @Trim({ nullify: false })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  label?: string;

  @ApiPropertyOptional({
    description:
      'The earlier step a percent is taken of, or a subtotal starts adding from; a subtotal with none adds everything above it',
    example: 10,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  fromStepNumber?: number;

  @ApiPropertyOptional({
    description:
      'With fromStepNumber, the last step of the range: the price elements on those steps are added together',
    example: 30,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  toStepNumber?: number;

  @ApiProperty({ description: 'Applied only when entered by hand on a document, never worked out' })
  @IsBoolean()
  isManual: boolean;

  @ApiProperty({ description: 'The line cannot be priced while this step has no value' })
  @IsBoolean()
  isRequired: boolean;

  @ApiProperty({ description: 'Worked out and shown, but not part of the price' })
  @IsBoolean()
  isStatistical: boolean;
}
