import type { PriceCalculation, PriceElement, PriceElementKind, PriceElementSource } from '@/db/schema';

export class PriceElementDto {
  id: string;
  code: string;
  name: string;
  kind: PriceElementKind;
  source: PriceElementSource;
  calculation: PriceCalculation;
  priceSearchSequenceId: string | null;
  priceSearchSequenceName: string | null;
  isActive: boolean;
  schemeCount: number;
  canDelete: boolean;
  createdAt: string;
  updatedAt: string;

  static from(
    entity: PriceElement,
    options: { priceSearchSequenceName: string | null; schemeCount: number },
  ): PriceElementDto {
    const dto = new PriceElementDto();
    dto.id = entity.id;
    dto.code = entity.code;
    dto.name = entity.name;
    dto.kind = entity.kind;
    dto.source = entity.source;
    dto.calculation = entity.calculation;
    dto.priceSearchSequenceId = entity.priceSearchSequenceId;
    dto.priceSearchSequenceName = options.priceSearchSequenceName;
    dto.isActive = entity.isActive;
    dto.schemeCount = options.schemeCount;
    dto.canDelete = options.schemeCount === 0;
    dto.createdAt = entity.createdAt.toISOString();
    dto.updatedAt = entity.updatedAt.toISOString();
    return dto;
  }
}
