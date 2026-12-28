import Decimal from '@vritti/api-sdk/decimal';
import { pluralize } from '@vritti/api-sdk/pluralize';

// Whether a quantity is written with no more decimals than its unit takes
export function fitsDecimals(quantity: Decimal.Value, decimals: number): boolean {
  return new Decimal(quantity).decimalPlaces() <= decimals;
}

// The entered quantities with more decimals than their unit takes, each with what to say on its own field
export function overDecimals(
  entered: { field: string; quantity: number | null | undefined }[],
  unit: { symbol: string; decimals: number },
): { field: string; message: string }[] {
  return entered.flatMap(({ field, quantity }) =>
    quantity === null || quantity === undefined || fitsDecimals(quantity, unit.decimals)
      ? []
      : [{ field, message: decimalsMessage(unit.symbol, unit.decimals) }],
  );
}

// What to say about a quantity with more decimals than its unit takes
export function decimalsMessage(symbol: string, decimals: number): string {
  if (decimals === 0) return `Whole ${symbol} only`;
  return `At most ${pluralize('decimal', decimals, true)} of ${symbol}`;
}
