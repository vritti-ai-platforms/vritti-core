import type { PriceElementKind, PriceExclusionGroup } from '@/db/schema';

export interface ExclusionGroupElementRow {
  priceExclusionGroupId: string;
  priceElementId: string;
  priceElementName: string;
  priceElementKind: PriceElementKind;
}

export type PriceExclusionGroupRow = PriceExclusionGroup & { schemeCount: number };

export class PriceExclusionGroupElementDto {
  priceElementId: string;
  priceElementName: string;
  priceElementKind: PriceElementKind;
}

export class PriceExclusionGroupDto {
  id: string;
  code: string;
  name: string;
  elements: PriceExclusionGroupElementDto[];
  schemeCount: number;
  canDelete: boolean;
  createdAt: string;
  updatedAt: string;

  static from(row: PriceExclusionGroupRow, elements: ExclusionGroupElementRow[]): PriceExclusionGroupDto {
    const dto = new PriceExclusionGroupDto();
    dto.id = row.id;
    dto.code = row.code;
    dto.name = row.name;
    dto.elements = elements
      .filter((element) => element.priceExclusionGroupId === row.id)
      .map(({ priceElementId, priceElementName, priceElementKind }) => ({
        priceElementId,
        priceElementName,
        priceElementKind,
      }));
    dto.schemeCount = row.schemeCount;
    dto.canDelete = row.schemeCount === 0;
    dto.createdAt = row.createdAt.toISOString();
    dto.updatedAt = row.updatedAt.toISOString();
    return dto;
  }
}
