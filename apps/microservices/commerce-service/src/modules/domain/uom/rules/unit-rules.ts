import { ConflictException, ValidationException } from '@vritti/api-sdk/exceptions';
import {
  findStandardMeasure,
  findStandardUnit,
  findStandardUnitBySymbol,
  mainStandardUnitOf,
  ownTwinOf,
  type StandardMeasureEntry,
  type StandardUnit,
  standardTwinOf,
  standardUnitsOf,
  type Uom,
} from '@/db/schema';
import { type OwnTwinDto, UomDto } from '../dto/entity/uom.dto';
import type { UnitWithUse } from '../repositories/uom.repository';
import { isSameSize } from './unit-sizes';

// Refuses an own unit the standard list has in the same measure, or among the packing units (`measure` null); an own
// measure (undefined) has no list
export function assertNotListed(
  measure: StandardMeasureEntry | null | undefined,
  entered: { name: string; symbol: string },
): void {
  if (measure === undefined) return;
  const listed = standardTwinOf(standardUnitsOf(measure === null ? null : measure.code), entered);
  if (!listed) return;
  const field = listed.symbol === entered.symbol ? 'symbol' : 'name';
  throw new ConflictException({
    label: 'Already In The List',
    detail: `${listed.name} (${listed.symbol}) is already in the list. Add it from the list instead.`,
    errors: [{ field, message: 'Already in the list' }],
  });
}

// Refuses the symbol of a unit listed under any measure, which could not be added beside it
export function assertSymbolNotListed(symbol: string): void {
  const listed = findStandardUnitBySymbol(symbol);
  if (!listed) return;
  const place = listed.measureCode === null ? 'Packing Units' : findStandardMeasure(listed.measureCode)?.name;
  throw new ConflictException({
    label: 'Symbol Taken',
    detail: `"${listed.symbol}" is the symbol of ${listed.name}, under ${place}. Use another symbol, or add that unit from the list if it is the one you need.`,
    errors: [{ field: 'symbol', message: `Symbol of ${listed.name}, under ${place}` }],
  });
}

// Refuses a symbol another unit of the organization has
export function assertSymbolFree(symbol: string, sameSymbol: Pick<Uom, 'name'> | undefined): void {
  if (!sameSymbol) return;
  throw new ConflictException({
    label: 'Symbol In Use',
    detail: `Your unit ${sameSymbol.name} already has the symbol "${symbol}".`,
    errors: [{ field: 'symbol', message: `Used by ${sameSymbol.name}` }],
  });
}

// Refuses an own unit a code the standard list gives to another unit
export function assertUnCodeFree(unCode: string | undefined): void {
  const standard = unCode === undefined ? undefined : findStandardUnit(unCode);
  if (!standard) return;
  throw new ConflictException({
    label: 'Code In Use',
    detail: `${unCode} is the code of ${standard.name} in the standard list.`,
    errors: [{ field: 'unCode', message: `Code of ${standard.name}` }],
  });
}

// Returns the packing unit a new one of a fixed size counts in: one that is not itself sized in another
export function requirePackingBase(base: Uom | undefined): Uom {
  if (base && base.measureId === null && base.baseUnitId === null) return base;
  throw new ValidationException({
    detail: 'Pick a packing unit that is not itself a number of another one.',
    errors: [{ field: 'baseUnitId', message: 'Pick a packing unit of no fixed size' }],
  });
}

// Refuses changing anything but the decimals of a unit of the standard list
export function assertOnlyDecimalsChange(unit: Uom, changesMore: boolean): void {
  if (!unit.isStandard || !changesMore) return;
  throw new ConflictException({
    label: 'Standard Unit',
    detail: `${unit.name} comes from the standard list; only its decimals can change.`,
  });
}

// Refuses a new size for a unit something uses
export function assertSizeCanChange(unit: Uom, isUsed: boolean): void {
  if (!isUsed) return;
  throw new ConflictException({
    label: 'Unit In Use',
    detail: `${unit.symbol} is already used, so its size can't change: that would change what the recorded quantities mean. Add a new unit instead.`,
    errors: [{ field: 'baseUomQty', message: `${unit.symbol} is in use` }],
  });
}

// Refuses fewer decimals than recorded quantities, item conversions or records in another unit already need
export function assertDecimalsFit(unit: Uom, places: string[], itemNames: string[]): void {
  if (places.length === 0 && itemNames.length === 0) return;
  const where = [
    ...(places.length > 0 ? [`quantities in ${places.join(', ')}`] : []),
    ...(itemNames.length > 0 ? [`the units of ${shortList(itemNames)}`] : []),
  ].join(' and ');
  throw new ConflictException({
    label: 'More Decimals Are In Use',
    detail: `${unit.symbol} needs its decimals for ${where}.`,
    errors: [{ field: 'decimals', message: 'Recorded quantities need more' }],
  });
}

// Refuses removing a unit others are sized in, or that items, prices or documents use
export function assertUnitUnused(unit: Uom, isUsed: boolean, derivedSymbols: string[]): void {
  if (derivedSymbols.length > 0) {
    throw new ConflictException({
      label: 'Other Units Need It',
      detail: `${shortList(derivedSymbols)} are sized in ${unit.symbol}, so it can't be removed.`,
    });
  }
  if (!isUsed) return;
  throw new ConflictException({
    label: 'Unit In Use',
    detail: `${unit.name} is already used by items, prices or documents, so it can't be removed.`,
  });
}

// Lists the standard units of a measure, or of the packing units, as the organization has them or could add them, then
// its own
export function listUnits(listed: StandardUnit[], rows: UnitWithUse[]): UomDto[] {
  const units = rows.map((row) => row.unit);
  const byCode = new Map(rows.filter((row) => row.unit.isStandard).map((row) => [row.unit.unCode, row]));
  return [
    ...listed.map((unit) => {
      const added = byCode.get(unit.unCode);
      if (added) return UomDto.fromOwned(added.unit, added.baseSymbol, added.isUsed);
      return UomDto.fromStandard(unit, ownTwinIn(units, unit));
    }),
    ...rows.filter((row) => !row.unit.isStandard).map((row) => UomDto.fromOwned(row.unit, row.baseSymbol, row.isUsed)),
  ];
}

// Describes the organization's own unit that repeats a standard one it has not added
export function ownTwinIn(units: Uom[], standard: StandardUnit): OwnTwinDto | null {
  const own = units.filter((unit) => !unit.isStandard);
  const twin = ownTwinOf(own, standard);
  if (!twin) return null;
  const main = mainStandardUnitOf(standard);
  const base = main ? units.find((unit) => unit.isStandard && unit.unCode === main.unCode) : undefined;
  const ownBase = own.find((unit) => unit.id === twin.baseUnitId);
  const baseMatches = main
    ? base
      ? twin.baseUnitId === base.id
      : ownBase !== undefined && standardTwinOf(standardUnitsOf(standard.measureCode), ownBase) === main
    : twin.baseUnitId === null;
  return {
    id: twin.id,
    name: twin.name,
    symbol: twin.symbol,
    sameSize: baseMatches && twin.baseOffset === standard.baseOffset && isSameSize(twin, standard),
  };
}

// Returns up to three names, then how many more
function shortList(names: string[]): string {
  const shown = names.slice(0, 3).join(', ');
  return names.length > 3 ? `${shown} and ${names.length - 3} more` : shown;
}
