import Decimal from '@vritti/api-sdk/decimal';
import { type CurrencyCode, resolveCurrency } from '@vritti/api-sdk/money';
import { IsInt, IsPositive, Max } from 'class-validator';

// The most either side of an exchange ratio holds, as a unit conversion's sides do (int4)
export const MAX_EXCHANGE_UNITS = 2_147_483_647;

// An exchange rate as two whole numbers, like a unit conversion: `fromUnits` of one currency are worth `toUnits` of
// another (10,000 USD = 832,567 INR). Nothing is kept as a decimal, so reading it the other way round is exact
export interface ExchangeRatio {
  fromUnits: number;
  toUnits: number;
}

// One currency in itself
export const UNIT_EXCHANGE_RATIO: ExchangeRatio = { fromUnits: 1, toUnits: 1 };

// An exchange ratio as a request carries it
export class ExchangeRatioDto implements ExchangeRatio {
  @IsInt()
  @IsPositive()
  @Max(MAX_EXCHANGE_UNITS)
  fromUnits: number;

  @IsInt()
  @IsPositive()
  @Max(MAX_EXCHANGE_UNITS)
  toUnits: number;
}

// Converts an amount in minor units of one currency into minor units of another at a ratio of their whole units; the
// currencies' exponents differ (JPY 0, INR 2, KWD 3), so the minor units are rescaled too. Rounds half up, once
export function convertMinorAt(minor: bigint, from: string, to: string, ratio: ExchangeRatio): bigint {
  return BigInt(exactMinorAt(minor.toString(), from, to, ratio).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0));
}

// Converts an amount as convertMinorAt does but leaves it unrounded, for a price still to be multiplied by a quantity
export function exactMinorAt(minor: Decimal.Value, from: string, to: string, ratio: ExchangeRatio): Decimal {
  const fromExponent = Number(resolveCurrency(from as CurrencyCode).exponent);
  const toExponent = Number(resolveCurrency(to as CurrencyCode).exponent);
  return new Decimal(minor)
    .times(ratio.toUnits)
    .times(new Decimal(10).pow(toExponent - fromExponent))
    .dividedBy(ratio.fromUnits);
}

// The same ratio in its smallest whole numbers (200 : 16,650 is 4 : 333)
export function reducedExchangeRatio(ratio: ExchangeRatio): ExchangeRatio {
  let a = ratio.fromUnits;
  let b = ratio.toUnits;
  while (b !== 0) [a, b] = [b, a % b];
  return { fromUnits: ratio.fromUnits / a, toUnits: ratio.toUnits / a };
}

// Whether two ratios say the same rate, however each is written
export function sameExchangeRatio(a: ExchangeRatio, b: ExchangeRatio): boolean {
  return BigInt(a.fromUnits) * BigInt(b.toUnits) === BigInt(a.toUnits) * BigInt(b.fromUnits);
}

// Whether a ratio leaves an amount as it is
export function isUnitExchangeRatio(ratio: ExchangeRatio): boolean {
  return ratio.fromUnits === ratio.toUnits;
}

// A ratio in words: "10,000 USD = 832,567 INR"
export function exchangeRatioText(ratio: ExchangeRatio, from: string, to: string): string {
  return `${ratio.fromUnits} ${from} = ${ratio.toUnits} ${to}`;
}

// A rate of a type as its lookup reads it: one pair of currencies in the direction it was entered
export interface ExchangeRateEntry extends ExchangeRatio {
  fromCurrencyCode: string;
  toCurrencyCode: string;
}

// How a rate type's entries are read: both ways or only as entered, and through a reference currency or pair by pair
export interface ExchangeRateRule {
  twoWay: boolean;
  referenceCurrencyCode: string | null;
}

// A ratio read the other way round
export function reversedExchangeRatio(ratio: ExchangeRatio): ExchangeRatio {
  return { fromUnits: ratio.toUnits, toUnits: ratio.fromUnits };
}

// The ratio that takes an amount through two ratios in turn (A to B, then B to C), in its smallest whole numbers. A
// side that outgrows what a ratio holds is scaled down with the other, the only place a rate loses exactness
export function chainedExchangeRatio(first: ExchangeRatio, second: ExchangeRatio): ExchangeRatio {
  let fromUnits = BigInt(first.fromUnits) * BigInt(second.fromUnits);
  let toUnits = BigInt(first.toUnits) * BigInt(second.toUnits);
  let a = fromUnits;
  let b = toUnits;
  while (b !== 0n) [a, b] = [b, a % b];
  fromUnits /= a;
  toUnits /= a;
  const largest = fromUnits > toUnits ? fromUnits : toUnits;
  if (largest > BigInt(MAX_EXCHANGE_UNITS)) {
    const scale = new Decimal(MAX_EXCHANGE_UNITS).dividedBy(largest.toString());
    const scaled = (units: bigint) =>
      Decimal.max(1, new Decimal(units.toString()).times(scale).toDecimalPlaces(0, Decimal.ROUND_HALF_UP)).toNumber();
    return { fromUnits: scaled(fromUnits), toUnits: scaled(toUnits) };
  }
  return { fromUnits: Number(fromUnits), toUnits: Number(toUnits) };
}

// What one currency is worth in another by a rate type's entries in force, or nothing when they do not say. A pair is
// read as entered, the other way round where the type is two-way, and through the type's reference currency when it
// has one (each currency's own rate against it, either way round)
export function resolveExchangeRatio(
  rule: ExchangeRateRule,
  from: string,
  to: string,
  entries: ExchangeRateEntry[],
): ExchangeRatio | null {
  if (from === to) return UNIT_EXCHANGE_RATIO;
  const reference = rule.referenceCurrencyCode;
  if (reference === null) return pairRatio(entries, from, to, rule.twoWay);
  const toReference = from === reference ? UNIT_EXCHANGE_RATIO : pairRatio(entries, from, reference, true);
  const fromReference = to === reference ? UNIT_EXCHANGE_RATIO : pairRatio(entries, reference, to, true);
  if (toReference === null || fromReference === null) return null;
  return chainedExchangeRatio(toReference, fromReference);
}

function pairRatio(entries: ExchangeRateEntry[], from: string, to: string, bothWays: boolean): ExchangeRatio | null {
  const entered = entries.find((entry) => entry.fromCurrencyCode === from && entry.toCurrencyCode === to);
  if (entered) return { fromUnits: entered.fromUnits, toUnits: entered.toUnits };
  if (!bothWays) return null;
  const opposite = entries.find((entry) => entry.fromCurrencyCode === to && entry.toCurrencyCode === from);
  return opposite ? reversedExchangeRatio(opposite) : null;
}
