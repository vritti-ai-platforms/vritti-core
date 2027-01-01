import {
  mainStandardUnitOf,
  ownTwinOf,
  type StandardUnit,
  standardTwinOf,
  standardUnitsOf,
  type Uom,
} from '@/db/schema';
import type { UnitTableRow, UnitWithUse } from '../../repositories/uom.repository';
import { isSameSize } from '../../rules/unit-sizes';

// The organization's own unit that repeats a standard one: turning the standard one on takes it over when it is the
// same size, and is refused when it is not
export class OwnTwinDto {
  id: string;
  name: string;
  symbol: string;
  sameSize: boolean;

  // Describes the one of `units` that repeats a listed unit not added yet, if any
  static from(listed: StandardUnit, units: Uom[]): OwnTwinDto | null {
    const own = units.filter((unit) => !unit.isStandard);
    const twin = ownTwinOf(own, listed);
    if (!twin) return null;
    const main = mainStandardUnitOf(listed);
    const base = main ? units.find((unit) => unit.isStandard && unit.unCode === main.unCode) : undefined;
    const ownBase = own.find((unit) => unit.id === twin.baseUnitId);
    const baseMatches = main
      ? base
        ? twin.baseUnitId === base.id
        : ownBase !== undefined && standardTwinOf(standardUnitsOf(listed.measureCode), ownBase) === main
      : twin.baseUnitId === null;
    const dto = new OwnTwinDto();
    dto.id = twin.id;
    dto.name = twin.name;
    dto.symbol = twin.symbol;
    dto.sameSize = baseMatches && twin.baseOffset === listed.baseOffset && isSameSize(twin, listed);
    return dto;
  }
}

// A unit the organization has, or one of the standard list it has not added (`id` null)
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

  // A list's units in its own order, each as the organization has it or could add it, then the organization's own
  static listFrom(listed: StandardUnit[], added: UnitWithUse[]): UomDto[] {
    const units = added.map((row) => row.unit);

    const listedUnits = listed.map((listedUnit) => {
      const row = added.find(({ unit }) => unit.isStandard && unit.unCode === listedUnit.unCode);
      if (row) return UomDto.fromOwned(row.unit, row.baseSymbol, row.isUsed);
      return UomDto.fromStandard(listedUnit, OwnTwinDto.from(listedUnit, units));
    });
    const ownUnits = added
      .filter((row) => !row.unit.isStandard)
      .map((row) => UomDto.fromOwned(row.unit, row.baseSymbol, row.isUsed));

    return [...listedUnits, ...ownUnits];
  }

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
