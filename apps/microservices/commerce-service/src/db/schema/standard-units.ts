import Decimal from '@vritti/api-sdk/decimal';
import list from './standard-unit-list.json';

// One unit of the standard list. `uomQty` of it are worth `baseUomQty` of its measure's main unit, the first listed;
// `baseOffset` is added to a reading in it before that size applies (°F, K)
export type StandardUnit = {
  unCode: string;
  symbol: string;
  name: string;
  uomQty: number;
  baseUomQty: number;
  baseOffset: number | null;
  decimals: number;
  isMain: boolean;
  measureCode: string | null;
};

export type StandardMeasureEntry = { code: string; name: string; units: StandardUnit[] };

type ListedUnit = {
  unCode: string;
  symbol: string;
  name: string;
  uomQty: number;
  baseUomQty: number;
  decimals: number;
  baseOffset?: number;
};
type ListedPackingUnit = { unCode: string; symbol: string; name: string; decimals: number; pieces?: number };

// The measures an item's own figures and delivery costs are read in
export const StandardMeasureValues = { WEIGHT: 'WEIGHT', VOLUME: 'VOLUME', LENGTH: 'LENGTH' } as const;
export type StandardMeasure = (typeof StandardMeasureValues)[keyof typeof StandardMeasureValues];

// The unit a packing unit of a fixed number of pieces (dozen, gross) counts in
const PIECE_CODE = 'H87';

const listedMeasures: { code: string; name: string; units: ListedUnit[] }[] = list.measures;
const listedPacking: ListedPackingUnit[] = list.packing;

export const STANDARD_MEASURES: StandardMeasureEntry[] = listedMeasures.map((measure) => ({
  code: measure.code,
  name: measure.name,
  units: measure.units.map((unit, index) => ({
    ...unit,
    baseOffset: unit.baseOffset === undefined ? null : unit.baseOffset,
    isMain: index === 0,
    measureCode: measure.code,
  })),
}));

export const STANDARD_PACKING_UNITS: StandardUnit[] = listedPacking.map(({ pieces, ...unit }) => ({
  ...unit,
  uomQty: 1,
  baseUomQty: pieces === undefined ? 1 : pieces,
  baseOffset: null,
  isMain: pieces === undefined,
  measureCode: null,
}));

// How many of the small unit figures are kept in — grams, millilitres, millimetres — one of the measure's main unit
// (kg, l, m) comes to
const FIGURE_UNITS_PER_MAIN_UNIT = 1000;

const UNITS_BY_CODE = new Map(
  [...STANDARD_MEASURES.flatMap((measure) => measure.units), ...STANDARD_PACKING_UNITS].map((unit) => [
    unit.unCode,
    unit,
  ]),
);
const MEASURES_BY_CODE = new Map(STANDARD_MEASURES.map((measure) => [measure.code, measure]));

export function findStandardUnit(unCode: string): StandardUnit | undefined {
  return UNITS_BY_CODE.get(unCode);
}

export function findStandardMeasure(code: string): StandardMeasureEntry | undefined {
  return MEASURES_BY_CODE.get(code);
}

// The standard unit another one of the list is sized in: its measure's main unit, or the piece; none for a main unit
export function mainStandardUnitOf(unit: StandardUnit): StandardUnit | undefined {
  if (unit.isMain) return undefined;
  if (unit.measureCode === null) return UNITS_BY_CODE.get(PIECE_CODE);
  return MEASURES_BY_CODE.get(unit.measureCode)?.units[0];
}

// The listed units of a measure, or the listed packing units when there is no measure
export function standardUnitsOf(measureCode: string | null): StandardUnit[] {
  if (measureCode === null) return STANDARD_PACKING_UNITS;
  const measure = MEASURES_BY_CODE.get(measureCode);
  return measure ? measure.units : [];
}

// The listed unit an entered name and symbol repeat, if any: the same symbol, or the same name or symbol whatever its
// capitals where only one listed unit reads that way (mW and MW do not)
export function standardTwinOf(
  units: StandardUnit[],
  entered: { name: string; symbol: string },
): StandardUnit | undefined {
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  const exact = units.find((unit) => unit.symbol === entered.symbol || same(unit.name, entered.name));
  if (exact) return exact;
  const alike = units.filter((unit) => same(unit.symbol, entered.symbol));
  return alike.length === 1 ? alike[0] : undefined;
}

// The organization's own unit a standard one repeats, read the same way round
export function ownTwinOf<TUnit extends { name: string; symbol: string }>(
  own: TUnit[],
  unit: StandardUnit,
): TUnit | undefined {
  const listed = standardUnitsOf(unit.measureCode);
  return own.find((row) => standardTwinOf(listed, row)?.unCode === unit.unCode);
}

// How many grams, millilitres or millimetres one of a unit of weight, volume or length comes to
export function figureUnitsIn(unit: { baseUomQty: number; uomQty: number }): Decimal {
  return new Decimal(unit.baseUomQty).times(FIGURE_UNITS_PER_MAIN_UNIT).dividedBy(unit.uomQty);
}
