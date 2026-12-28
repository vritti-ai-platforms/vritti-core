import { mainStandardUnitOf, type StandardUnit, type Uom } from '@/db/schema';
import type { UnitTableRow } from '../../repositories/uom.repository';

// The organization's own unit that repeats a standard one: turning the standard one on takes it over when it is the
// same size, and is refused when it is not
export class OwnTwinDto {
  id: string;
  name: string;
  symbol: string;
  sameSize: boolean;
}

// A unit the organization has, or one of the standard list it has not turned on (`id` null)
export class UomDto {
  id: string | null;
  unCode: string | null;
  measureId: string | null;
  name: string;
  symbol: string;
  isStandard: boolean;
  isOn: boolean;
  isMain: boolean;
  baseUnitId: string | null;
  baseSymbol: string | null;
  baseUomQty: number;
  uomQty: number;
  baseOffset: number | null;
  decimals: number;
  isUsed: boolean;
  ownTwin: OwnTwinDto | null;

  static fromOwned(row: Uom, baseSymbol: string | null, isUsed: boolean): UomDto {
    const dto = new UomDto();
    dto.id = row.id;
    dto.unCode = row.unCode;
    dto.measureId = row.measureId;
    dto.name = row.name;
    dto.symbol = row.symbol;
    dto.isStandard = row.isStandard;
    dto.isOn = true;
    dto.isMain = row.baseUnitId === null;
    dto.baseUnitId = row.baseUnitId;
    dto.baseSymbol = baseSymbol;
    dto.baseUomQty = row.baseUomQty;
    dto.uomQty = row.uomQty;
    dto.baseOffset = row.baseOffset;
    dto.decimals = row.decimals;
    dto.isUsed = isUsed;
    dto.ownTwin = null;
    return dto;
  }

  static fromTableRow(row: UnitTableRow, ownTwin: OwnTwinDto | null): UomDto {
    return Object.assign(new UomDto(), row, { ownTwin });
  }

  static fromStandard(unit: StandardUnit, ownTwin: OwnTwinDto | null): UomDto {
    const main = mainStandardUnitOf(unit);
    const dto = new UomDto();
    dto.id = null;
    dto.unCode = unit.unCode;
    dto.measureId = null;
    dto.name = unit.name;
    dto.symbol = unit.symbol;
    dto.isStandard = true;
    dto.isOn = false;
    dto.isMain = unit.isMain;
    dto.baseUnitId = null;
    dto.baseSymbol = main ? main.symbol : null;
    dto.baseUomQty = unit.baseUomQty;
    dto.uomQty = unit.uomQty;
    dto.baseOffset = unit.baseOffset;
    dto.decimals = unit.decimals;
    dto.isUsed = false;
    dto.ownTwin = ownTwin;
    return dto;
  }
}
