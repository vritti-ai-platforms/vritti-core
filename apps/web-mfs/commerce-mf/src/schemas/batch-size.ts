import type { CurrencyValue } from '@vritti/quantum-ui/currency';
import Decimal from '@vritti/quantum-ui/decimal';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import type { SelectValue } from '@vritti/quantum-ui/Select';
import { type NumericFieldOptions, z, zodNumericField } from '@vritti/quantum-ui/zod';

export const UomSizeKindValues = {
  FIXED: 'FIXED',
  PIECES_BY_BATCH: 'PIECES_BY_BATCH',
  CONTENT_BY_BATCH: 'CONTENT_BY_BATCH',
} as const;
export type UomSizeKind = (typeof UomSizeKindValues)[keyof typeof UomSizeKindValues];

export const UOM_SIZE_KIND_LABELS: Record<UomSizeKind, string> = {
  FIXED: 'The same for every batch',
  PIECES_BY_BATCH: 'Pieces that differ by batch',
  CONTENT_BY_BATCH: 'Content that differs by batch',
};

export const UOM_SIZE_KIND_OPTIONS = [
  { value: UomSizeKindValues.FIXED, label: UOM_SIZE_KIND_LABELS.FIXED, description: '1 box = 10 strips' },
  {
    value: UomSizeKindValues.PIECES_BY_BATCH,
    label: UOM_SIZE_KIND_LABELS.PIECES_BY_BATCH,
    description: 'Counted in whole pieces, such as cheese wheels',
  },
  {
    value: UomSizeKindValues.CONTENT_BY_BATCH,
    label: UOM_SIZE_KIND_LABELS.CONTENT_BY_BATCH,
    description: 'Only priced by, such as the fat in milk',
  },
];

// An item's one unit whose size is measured on every batch, with the size it usually is
export interface UnitByBatch {
  uomId: string;
  symbol: string;
  decimals: number;
  uomQty: number;
  primaryUomQty: number;
  sizeKind: UomSizeKind;
  tolerancePercent: number | null;
}

// The unit with the item's stock unit it is measured against
export interface BatchUnit extends UnitByBatch {
  primarySymbol: string;
  primaryDecimals: number;
}

// What a batch was measured at: so much of the unit comes to so much of the stock unit
export interface BatchSize {
  uomQty: number;
  primaryUomQty: number;
}

export interface MeasuredBatchSize extends BatchSize {
  uomSymbol: string;
}

// What one unit of the content of the goods costs, for a price of the content
export interface ContentPrice {
  unitPrice: CurrencyValue;
  uomSymbol: string;
}

// What a price form starts with for a price already set: the content's price where it was agreed for the content
export function enteredUnitPrice(price: { unitPrice: CurrencyValue; contentPrice: ContentPrice | null }): {
  unitPrice: CurrencyValue;
  pricedByContent: boolean;
} {
  return price.contentPrice
    ? { unitPrice: price.contentPrice.unitPrice, pricedByContent: true }
    : { unitPrice: price.unitPrice, pricedByContent: false };
}

// What an entered price is per: the content of the goods, else the unit they are priced in
export function pricedPerSymbol(
  unit: UnitByBatch | null | undefined,
  pricedByContent: boolean | undefined,
  uomSymbol: string | undefined,
): string | undefined {
  return unit && pricedByContent ? unit.symbol : uomSymbol;
}

const UNUSED_NUMBER = z.union([z.number(), z.nan()]).optional();

// A number asked for only in some cases; where it is not, whatever the hidden field holds passes
export function numericFieldWhen(
  asked: boolean,
  options: Omit<NumericFieldOptions, 'nullable'>,
): z.ZodType<number | undefined, number | undefined> {
  return asked ? zodNumericField(options) : UNUSED_NUMBER;
}

// Whether goods entered in a unit are asked for their pieces: an item counted in pieces, entered in another unit
export function asksForPieces(unit: UnitByBatch | null | undefined, uomId: SelectValue | undefined): boolean {
  return unit?.sizeKind === UomSizeKindValues.PIECES_BY_BATCH && !!uomId && uomId !== unit.uomId;
}

// How much of what the goods hold a quantity of them has, at the size its batch was measured at
export function contentOfQuantity(quantity: number, unit: BatchSize, size: BatchSize, contentDecimals: number): number {
  return new Decimal(quantity)
    .times(unit.primaryUomQty)
    .dividedBy(unit.uomQty)
    .times(size.uomQty)
    .dividedBy(size.primaryUomQty)
    .toDecimalPlaces(contentDecimals, Decimal.ROUND_HALF_UP)
    .toNumber();
}

// The measured size of a batch, asked for only when the item has a unit that varies by batch
export function batchSizeField(
  unit: BatchUnit | null | undefined,
): z.ZodType<BatchSize | undefined, BatchSize | undefined> {
  if (!unit) return z.custom<BatchSize | undefined>().optional();
  return z.object(
    {
      uomQty: zodNumericField({ required: 'Measure is required', positive: true, decimals: unit.decimals }),
      primaryUomQty: zodNumericField({
        required: 'Measure is required',
        positive: true,
        decimals: unit.primaryDecimals,
      }),
    },
    { error: 'Measure is required' },
  );
}

// "Usually 10 wheel = 103 kg, up to 8% more or less"
export function usualSizeText(unit: BatchUnit): string {
  const usual = `Usually ${unit.uomQty} ${unit.symbol} = ${unit.primaryUomQty} ${unit.primarySymbol}`;
  return unit.tolerancePercent === null ? usual : `${usual}, up to ${unit.tolerancePercent}% more or less`;
}

// "10 wheels", the pieces of an item counted in them
export function piecesText(pieces: number, symbol: string): string {
  return pluralize(symbol, pieces, true);
}
