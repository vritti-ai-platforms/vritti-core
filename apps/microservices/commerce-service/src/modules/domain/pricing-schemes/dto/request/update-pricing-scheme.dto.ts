import { Trim } from '@vritti/api-sdk/decorators';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { PricingSchemeExclusionInputDto } from './pricing-scheme-exclusion-input.dto';
import { PricingSchemeStepInputDto } from './pricing-scheme-step-input.dto';

export class UpdatePricingSchemeDto {
  @IsUUID('7')
  id: string;

  @Trim({ nullify: false })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => PricingSchemeStepInputDto)
  steps: PricingSchemeStepInputDto[];

  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => PricingSchemeExclusionInputDto)
  exclusions: PricingSchemeExclusionInputDto[];
}
