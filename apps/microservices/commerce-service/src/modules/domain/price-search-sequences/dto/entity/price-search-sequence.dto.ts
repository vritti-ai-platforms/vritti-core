import type { PriceKeyField, PriceSearchSequence } from '@/db/schema';

export class PriceSearchStepDto {
  // The fields a record must be keyed by to be found here; none means a record for everyone and everything
  keyFields: PriceKeyField[];
  // Whether finding a record here ends the search
  isExclusive: boolean;
}

export class PriceSearchSequenceDto {
  id: string;
  code: string;
  name: string;
  steps: PriceSearchStepDto[];
  elementCount: number;
  canDelete: boolean;
  createdAt: string;
  updatedAt: string;

  static from(
    entity: PriceSearchSequence,
    options: { steps: PriceSearchStepDto[]; elementCount: number },
  ): PriceSearchSequenceDto {
    const dto = new PriceSearchSequenceDto();
    dto.id = entity.id;
    dto.code = entity.code;
    dto.name = entity.name;
    dto.steps = options.steps;
    dto.elementCount = options.elementCount;
    dto.canDelete = options.elementCount === 0;
    dto.createdAt = entity.createdAt.toISOString();
    dto.updatedAt = entity.updatedAt.toISOString();
    return dto;
  }
}
