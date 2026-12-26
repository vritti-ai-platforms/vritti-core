import { Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';
import { type PricingSchemeStepKind, PricingSchemeStepKindValues } from '@/db/schema';

export class PricingSchemeStepInputDto {
  @IsInt()
  @Min(1)
  @Max(9990)
  stepNumber: number;

  @IsIn(Object.values(PricingSchemeStepKindValues))
  kind: PricingSchemeStepKind;

  @IsOptional()
  @IsUUID('7')
  priceElementId?: string;

  @IsOptional()
  @Trim({ nullify: false })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  label?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  fromStepNumber?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  toStepNumber?: number;

  @IsBoolean()
  isManual: boolean;

  @IsBoolean()
  isRequired: boolean;

  @IsBoolean()
  isStatistical: boolean;
}
