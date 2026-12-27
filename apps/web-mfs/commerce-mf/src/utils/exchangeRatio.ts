import Decimal from '@vritti/quantum-ui/decimal';

// The most either side of an exchange ratio holds
export const MAX_EXCHANGE_UNITS = 2_147_483_647;

// An exchange rate as two whole numbers, like a unit conversion: `fromUnits` of one currency are worth `toUnits` of
// another. Rates travel and are stored this way; a form shows and takes the rate of one unit
export interface ExchangeRatio {
  fromUnits: number;
  toUnits: number;
}

function greatestCommonDivisor(a: number, b: number): number {
  return b === 0 ? a : greatestCommonDivisor(b, a % b);
}

// The whole-number ratio a typed rate stands for: 83.25 is 4 of one currency for 333 of the other
export function ratioOfRate(rate: number): ExchangeRatio {
  const typed = new Decimal(rate);
  const fromUnits = new Decimal(10).pow(typed.decimalPlaces()).toNumber();
  const toUnits = typed.times(fromUnits).toNumber();
  const divisor = greatestCommonDivisor(fromUnits, toUnits);
  return { fromUnits: fromUnits / divisor, toUnits: toUnits / divisor };
}

// Whether a typed rate fits as a ratio; one with too many digits does not
export function rateFitsRatio(rate: number): boolean {
  const { fromUnits, toUnits } = ratioOfRate(rate);
  return Number.isInteger(toUnits) && fromUnits <= MAX_EXCHANGE_UNITS && toUnits <= MAX_EXCHANGE_UNITS;
}

// What one unit is worth at a ratio, for showing and for a form to start from
export function rateOfRatio(ratio: ExchangeRatio): number {
  return new Decimal(ratio.toUnits).dividedBy(ratio.fromUnits).toDecimalPlaces(8).toNumber();
}
