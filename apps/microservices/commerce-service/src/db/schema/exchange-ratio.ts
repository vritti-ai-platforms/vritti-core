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
  const fromExponent = Number(resolveCurrency(from as CurrencyCode).exponent);
  const toExponent = Number(resolveCurrency(to as CurrencyCode).exponent);
  return BigInt(
    new Decimal(minor.toString())
      .times(ratio.toUnits)
      .times(new Decimal(10).pow(toExponent - fromExponent))
      .dividedBy(ratio.fromUnits)
      .toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
      .toFixed(0),
  );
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
