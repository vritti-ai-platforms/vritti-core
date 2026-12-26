import { ApiProperty } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsString, MaxLength, MinLength, ValidateNested } from 'class-validator';
import { PricingSchemeExclusionDto } from './pricing-scheme-exclusion.dto';
import { PricingSchemeStepDto } from './pricing-scheme-step.dto';

export class UpdatePricingSchemeDto {
  @Trim({ nullify: false })
  @ApiProperty({ description: 'Name', example: 'Retail pricing' })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name: string;

  @ApiProperty({ type: [PricingSchemeStepDto], description: 'The steps, in any order; they run by step number' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => PricingSchemeStepDto)
  steps: PricingSchemeStepDto[];

  @ApiProperty({ type: [PricingSchemeExclusionDto], description: 'Exclusion rules, in the order they are applied' })
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => PricingSchemeExclusionDto)
  exclusions: PricingSchemeExclusionDto[];
}
