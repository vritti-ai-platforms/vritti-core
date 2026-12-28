import Decimal from '@vritti/quantum-ui/decimal';
import { z, zodNumericField } from '@vritti/quantum-ui/zod';

export const MeasureValues = {
  WEIGHT: 'WEIGHT',
  VOLUME: 'VOLUME',
  LENGTH: 'LENGTH',
} as const;
export type Measure = (typeof MeasureValues)[keyof typeof MeasureValues];

export const BASE_MEASURE_SYMBOLS: Record<Measure, string> = {
  [MeasureValues.WEIGHT]: 'g',
  [MeasureValues.VOLUME]: 'ml',
  [MeasureValues.LENGTH]: 'mm',
};

export const DISPLAY_MEASURE_UNITS: Record<Measure, { symbol: string; baseUnits: number }> = {
  [MeasureValues.WEIGHT]: { symbol: 'kg', baseUnits: 1000 },
  [MeasureValues.VOLUME]: { symbol: 'L', baseUnits: 1000 },
  [MeasureValues.LENGTH]: { symbol: 'cm', baseUnits: 10 },
};

// Converts a kg / L / cm value to g / ml / mm, keeping a blank value blank
export function toBaseMeasure(value: number | null, measure: Measure): number | null {
  if (value == null) return null;
  return new Decimal(value).times(DISPLAY_MEASURE_UNITS[measure].baseUnits).toDecimalPlaces(3).toNumber();
}

// Converts a g / ml / mm value to kg / L / cm, keeping a blank value blank
export function fromBaseMeasure(value: number | null, measure: Measure): number | null {
  if (value == null) return null;
  return new Decimal(value).div(DISPLAY_MEASURE_UNITS[measure].baseUnits).toNumber();
}

export interface MeasureFigures {
  weight: number | null;
  volume: number | null;
  length: number | null;
  width: number | null;
  height: number | null;
}

// A figure as it was entered; a null unit is the small one: grams, millilitres or millimetres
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

// What one pack weighs and measures as it was entered, each in its own unit; the three sizes share one
export interface PackFigureEntries {
  weight: FigureEntry | null;
  volume: FigureEntry | null;
  size: SizeEntry | null;
}

// An item's own figures: a pack's, and the weight of its contents without the packaging
export interface ItemFigureEntries extends PackFigureEntries {
  netWeight: FigureEntry | null;
}

const figure = zodNumericField({ nullable: true, positive: true, decimals: 6, max: 999_999_999.999 });

// Left empty for the small unit
const figureUnit = z.uuid().nullish();

export const packFiguresSchema = z.object({
  weight: figure,
  weightUomId: figureUnit,
  volume: figure,
  volumeUomId: figureUnit,
  length: figure,
  width: figure,
  height: figure,
  sizeUomId: figureUnit,
});

export type PackFiguresFormData = z.infer<typeof packFiguresSchema>;

// The net weight is compared here only when both weights are in one unit; the server compares every pair
export const itemFiguresSchema = packFiguresSchema
  .extend({ netWeight: figure, netWeightUomId: figureUnit })
  .superRefine((data, context) => {
    const sameUnit = data.weightUomId === data.netWeightUomId;
    if (sameUnit && data.weight !== null && data.netWeight !== null && data.netWeight > data.weight) {
      context.addIssue({ code: 'custom', path: ['netWeight'], message: 'Must not be above the weight' });
    }
  });

export type ItemFiguresFormData = z.infer<typeof itemFiguresSchema>;

export const EMPTY_PACK_FIGURES = {
  weight: null,
  volume: null,
  length: null,
  width: null,
  height: null,
} as const satisfies PackFiguresFormData;

function figureFormValues(entry: FigureEntry | null) {
  return entry === null ? { value: null, uomId: null } : { value: entry.value, uomId: entry.uomId };
}

// What a form of a pack's figures starts from: each as it was entered
export function packFiguresFormData({ weight, volume, size }: PackFigureEntries): PackFiguresFormData {
  const weightValues = figureFormValues(weight);
  const volumeValues = figureFormValues(volume);
  return {
    weight: weightValues.value,
    weightUomId: weightValues.uomId,
    volume: volumeValues.value,
    volumeUomId: volumeValues.uomId,
    ...(size === null
      ? { length: null, width: null, height: null, sizeUomId: null }
      : { length: size.length, width: size.width, height: size.height, sizeUomId: size.uomId }),
  };
}

// What a form of an item's own figures starts from
export function itemFiguresFormData(figures: ItemFigureEntries): ItemFiguresFormData {
  const netWeight = figureFormValues(figures.netWeight);
  return { ...packFiguresFormData(figures), netWeight: netWeight.value, netWeightUomId: netWeight.uomId };
}
