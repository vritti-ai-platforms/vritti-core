import type {
  PriceCalculation,
  PriceElementKind,
  PriceElementSource,
  PriceScaleBasis,
  PricingScheme,
  PricingSchemeStepKind,
} from '@/db/schema';

export class PricingSchemeStepDto {
  stepNumber: number;
  kind: PricingSchemeStepKind;
  priceElementId: string | null;
  priceElementName: string | null;
  priceElementKind: PriceElementKind | null;
  priceElementSource: PriceElementSource | null;
  priceElementCalculation: PriceCalculation | null;
  priceElementScaleBasis: PriceScaleBasis | null;
  label: string | null;
  fromStepNumber: number | null;
  toStepNumber: number | null;
}

export class PricingSchemeDto {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  steps: PricingSchemeStepDto[];
  createdAt: string;
  updatedAt: string;

  static from(entity: PricingScheme, steps: PricingSchemeStepDto[]): PricingSchemeDto {
    const dto = new PricingSchemeDto();
    dto.id = entity.id;
    dto.code = entity.code;
    dto.name = entity.name;
    dto.isActive = entity.isActive;
    dto.steps = steps;
    dto.createdAt = entity.createdAt.toISOString();
    dto.updatedAt = entity.updatedAt.toISOString();
    return dto;
  }
}
