import type { PriceSearchSequence, PriceSearchWhat, PriceSearchWho } from '@/db/schema';

export class PriceSearchStepDto {
  who: PriceSearchWho;
  what: PriceSearchWhat;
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
