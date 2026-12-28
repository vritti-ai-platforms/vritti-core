import Decimal from '@vritti/api-sdk/decimal';
import _ from '@vritti/api-sdk/lodash';
import { figureUnitsIn, type StandardMeasure, StandardMeasureValues } from './standard-units';

// The most one figure of an item comes to in grams, millilitres or millimetres
export const MAX_ITEM_FIGURE = 999_999_999.999;

// The decimals a figure is kept to in grams, millilitres and millimetres, and shown to in its unit
const FIGURE_DECIMALS = 6;

// What an item, or a pack of it, weighs and measures, kept in grams, millilitres and millimetres. Each names the unit
// it was entered in; none is the small unit itself. The three sizes share one unit
export interface ItemFigures {
  weight: number | null;
  netWeight: number | null;
  volume: number | null;
  length: number | null;
  width: number | null;
  height: number | null;
  weightUomId: string | null;
  netWeightUomId: string | null;
  volumeUomId: string | null;
  sizeUomId: string | null;
}

type FigureField = 'weight' | 'netWeight' | 'volume' | 'length' | 'width' | 'height';
type FigureUnitField = 'weightUomId' | 'netWeightUomId' | 'volumeUomId' | 'sizeUomId';

// A unit a figure may be entered in
export interface FigureUnit {
  id: string;
  symbol: string;
  measure: string | null;
  baseUomQty: number;
  uomQty: number;
  baseOffset: number | null;
}

export interface FigureEntry {
  value: number;
  uomId: string | null;
  symbol: string;
}

export interface SizeEntry {
  length: number | null;
  width: number | null;
  height: number | null;
  uomId: string | null;
  symbol: string;
}

// An item's figures as they were entered, each in its own unit
export interface ItemFigureEntries {
  weight: FigureEntry | null;
  netWeight: FigureEntry | null;
  volume: FigureEntry | null;
  size: SizeEntry | null;
}

interface FigureGroup {
  unitField: FigureUnitField;
  fields: FigureField[];
  measure: StandardMeasure;
  measureName: string;
  smallSymbol: string;
}

const FIGURE_GROUPS: FigureGroup[] = [
  {
    unitField: 'weightUomId',
    fields: ['weight'],
    measure: StandardMeasureValues.WEIGHT,
    measureName: 'weight',
    smallSymbol: 'g',
  },
  {
    unitField: 'netWeightUomId',
    fields: ['netWeight'],
    measure: StandardMeasureValues.WEIGHT,
    measureName: 'weight',
    smallSymbol: 'g',
  },
  {
    unitField: 'volumeUomId',
    fields: ['volume'],
    measure: StandardMeasureValues.VOLUME,
    measureName: 'volume',
    smallSymbol: 'ml',
  },
  {
    unitField: 'sizeUomId',
    fields: ['length', 'width', 'height'],
    measure: StandardMeasureValues.LENGTH,
    measureName: 'length',
    smallSymbol: 'mm',
  },
];

const FIGURE_UNIT_FIELDS = FIGURE_GROUPS.map((group) => group.unitField);

// The units figures name
export function figureUnitIds(figures: Partial<ItemFigures>[]): string[] {
  return _.uniq(figures.flatMap((each) => FIGURE_UNIT_FIELDS.flatMap((field) => each[field] ?? [])));
}

// Entered figures as they are kept, each turned from its unit into the small one, with what is wrong with them. Only
// what was entered is returned; a figure entered with no unit is in the small unit
export function storedItemFigures(
  entered: Partial<ItemFigures>,
  units: Map<string, FigureUnit>,
): { figures: Partial<ItemFigures>; errors: { field: string; message: string }[] } {
  const figures: Partial<ItemFigures> = {};
  const errors: { field: string; message: string }[] = [];
  for (const group of FIGURE_GROUPS) {
    const sent = group.fields.filter((field) => entered[field] !== undefined);
    const unitId = entered[group.unitField];
    if (sent.length === 0) {
      if (unitId) errors.push({ field: group.fields[0], message: 'Enter the figure with its unit' });
      continue;
    }
    const unit = unitId ? units.get(unitId) : null;
    if (unit === undefined || (unit && (unit.measure !== group.measure || unit.baseOffset !== null))) {
      errors.push({ field: group.unitField, message: `Pick a unit of ${group.measureName}` });
      continue;
    }
    const smallUnits = unit ? figureUnitsIn(unit) : new Decimal(1);
    for (const field of sent) {
      const value = entered[field];
      if (value === undefined || value === null) {
        figures[field] = null;
        continue;
      }
      const kept = new Decimal(value).times(smallUnits).toDecimalPlaces(FIGURE_DECIMALS);
      if (kept.lte(0)) errors.push({ field, message: `Too small to keep` });
      else if (kept.greaterThan(MAX_ITEM_FIGURE)) errors.push({ field, message: `Too large to keep` });
      else figures[field] = kept.toNumber();
    }
    figures[group.unitField] = unit && sent.some((field) => entered[field] !== null) ? unit.id : null;
  }
  return { figures, errors };
}

// Kept figures as they were entered: each in the unit it names, else the small one
export function itemFigureEntries(figures: ItemFigures, units: Map<string, FigureUnit>): ItemFigureEntries {
  const shownIn = (unitField: FigureUnitField, smallSymbol: string) => {
    const unitId = figures[unitField];
    const unit = unitId === null ? undefined : units.get(unitId);
    const smallUnits = unit ? figureUnitsIn(unit) : new Decimal(1);
    const inUnit = (value: number) =>
      new Decimal(value).dividedBy(smallUnits).toDecimalPlaces(FIGURE_DECIMALS).toNumber();
    return { inUnit, uomId: unit ? unit.id : null, symbol: unit ? unit.symbol : smallSymbol };
  };
  const entryOf = (value: number | null, unitField: FigureUnitField, smallSymbol: string): FigureEntry | null => {
    if (value === null) return null;
    const { inUnit, uomId, symbol } = shownIn(unitField, smallSymbol);
    return { value: inUnit(value), uomId, symbol };
  };
  const { length, width, height } = figures;
  const size = shownIn('sizeUomId', 'mm');
  const sideOf = (value: number | null) => (value === null ? null : size.inUnit(value));
  return {
    weight: entryOf(figures.weight, 'weightUomId', 'g'),
    netWeight: entryOf(figures.netWeight, 'netWeightUomId', 'g'),
    volume: entryOf(figures.volume, 'volumeUomId', 'ml'),
    size:
      length === null && width === null && height === null
        ? null
        : {
            length: sideOf(length),
            width: sideOf(width),
            height: sideOf(height),
            uomId: size.uomId,
            symbol: size.symbol,
          },
  };
}
