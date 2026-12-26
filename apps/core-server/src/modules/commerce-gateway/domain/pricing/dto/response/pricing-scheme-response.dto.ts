import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  PRICE_CALCULATIONS,
  PRICE_ELEMENT_KINDS,
  PRICE_ELEMENT_SOURCES,
  PRICE_SCALE_BASES,
} from '../request/create-price-element.dto';
import { PRICE_EXCLUSION_PROCEDURES } from '../request/pricing-scheme-exclusion.dto';
import { PRICING_SCHEME_STEP_KINDS } from '../request/pricing-scheme-step.dto';

export class PricingSchemeStepResponseDto {
  @ApiProperty() stepNumber: number;
  @ApiProperty({ enum: PRICING_SCHEME_STEP_KINDS }) kind: (typeof PRICING_SCHEME_STEP_KINDS)[number];
  @ApiPropertyOptional({ nullable: true }) priceElementId: string | null;
  @ApiPropertyOptional({ nullable: true }) priceElementName: string | null;
  @ApiPropertyOptional({ nullable: true, enum: PRICE_ELEMENT_KINDS })
  priceElementKind: (typeof PRICE_ELEMENT_KINDS)[number] | null;
  @ApiPropertyOptional({ nullable: true, enum: PRICE_ELEMENT_SOURCES })
  priceElementSource: (typeof PRICE_ELEMENT_SOURCES)[number] | null;
  @ApiPropertyOptional({ nullable: true, enum: PRICE_CALCULATIONS })
  priceElementCalculation: (typeof PRICE_CALCULATIONS)[number] | null;
  @ApiPropertyOptional({ nullable: true, enum: PRICE_SCALE_BASES })
  priceElementScaleBasis: (typeof PRICE_SCALE_BASES)[number] | null;
  @ApiPropertyOptional({ nullable: true }) label: string | null;
  @ApiPropertyOptional({ nullable: true }) fromStepNumber: number | null;
  @ApiPropertyOptional({ nullable: true }) toStepNumber: number | null;
  @ApiProperty() isManual: boolean;
  @ApiProperty() isRequired: boolean;
  @ApiProperty() isStatistical: boolean;
}

export class PricingSchemeExclusionResponseDto {
  @ApiProperty({ enum: PRICE_EXCLUSION_PROCEDURES }) procedure: (typeof PRICE_EXCLUSION_PROCEDURES)[number];
  @ApiProperty() priceExclusionGroupId: string;
  @ApiProperty() priceExclusionGroupName: string;
  @ApiPropertyOptional({ nullable: true }) secondPriceExclusionGroupId: string | null;
  @ApiPropertyOptional({ nullable: true }) secondPriceExclusionGroupName: string | null;
}

export class PricingSchemeResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() code: string;
  @ApiProperty() name: string;
  @ApiProperty() isActive: boolean;
  @ApiProperty({ type: [PricingSchemeStepResponseDto], description: 'The steps in the order they run' })
  steps: PricingSchemeStepResponseDto[];
  @ApiProperty({
    type: [PricingSchemeExclusionResponseDto],
    description: 'The exclusion rules in the order they are applied',
  })
  exclusions: PricingSchemeExclusionResponseDto[];
  @ApiProperty() createdAt: string;
  @ApiProperty() updatedAt: string;
}
