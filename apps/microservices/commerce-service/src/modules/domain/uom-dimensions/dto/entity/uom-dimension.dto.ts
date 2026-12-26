import type { UomDimension, UomMeasure } from '@/db/schema';
import type { DimensionBaseUnitRow } from '../../repositories/uom-dimensions.repository';

export class UomDimensionDto {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isPhysical: boolean;
  measure: UomMeasure | null;
  measureBaseSize: number | null;
  canEdit: boolean;
  canDelete?: boolean;
  baseUnits?: DimensionBaseUnitRow[];
  createdAt: string;
  updatedAt: string;

  static from(row: UomDimension, hasNoRefs?: boolean, baseUnits?: DimensionBaseUnitRow[]): UomDimensionDto {
    const dto = new UomDimensionDto();
    dto.id = row.id;
    dto.code = row.code;
    dto.name = row.name;
    dto.description = row.description;
    dto.isPhysical = row.isPhysical;
    dto.measure = row.measure;
    dto.measureBaseSize = row.measureBaseSize === null ? null : Number(row.measureBaseSize);
    dto.canEdit = true;
    if (hasNoRefs !== undefined) dto.canDelete = hasNoRefs;
    if (baseUnits) dto.baseUnits = baseUnits;
    dto.createdAt = row.createdAt.toISOString();
    dto.updatedAt = row.updatedAt.toISOString();
    return dto;
  }
}
