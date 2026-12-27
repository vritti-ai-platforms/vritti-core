import {
  chainedExchangeRatio,
  convertMinorAt,
  exchangeRatioText,
  isUnitExchangeRatio,
  reducedExchangeRatio,
  resolveExchangeRatio,
  sameExchangeRatio,
} from './exchange-ratio';

describe('exchange ratios', () => {
  it('converts at whole numbers and rounds once, at the end', () => {
    // 10,000 USD = 832,567 INR; $12.34 is ₹1,027.39 (1,027.387…)
    expect(convertMinorAt(1_234n, 'USD', 'INR', { fromUnits: 10_000, toUnits: 832_567 })).toBe(102_739n);
  });

  it('rescales between currencies with different smallest units', () => {
    // 100 JPY = 55 INR; ¥1,000 (no decimals) is ₹550.00
    expect(convertMinorAt(1_000n, 'JPY', 'INR', { fromUnits: 100, toUnits: 55 })).toBe(55_000n);
    // 1 KWD = 271 INR; 1.500 KWD (three decimals) is ₹406.50
    expect(convertMinorAt(1_500n, 'KWD', 'INR', { fromUnits: 1, toUnits: 271 })).toBe(40_650n);
  });

  it('reads the other way round exactly', () => {
    const there = convertMinorAt(100_000n, 'USD', 'INR', { fromUnits: 4, toUnits: 333 });
    expect(there).toBe(8_325_000n);
    expect(convertMinorAt(there, 'INR', 'USD', { fromUnits: 333, toUnits: 4 })).toBe(100_000n);
  });

  it('reduces a ratio and tells equal rates however they are written', () => {
    expect(reducedExchangeRatio({ fromUnits: 100, toUnits: 8_325 })).toEqual({ fromUnits: 4, toUnits: 333 });
    expect(sameExchangeRatio({ fromUnits: 100, toUnits: 8_325 }, { fromUnits: 4, toUnits: 333 })).toBe(true);
    expect(sameExchangeRatio({ fromUnits: 1, toUnits: 83 }, { fromUnits: 2, toUnits: 167 })).toBe(false);
    expect(isUnitExchangeRatio({ fromUnits: 7, toUnits: 7 })).toBe(true);
    expect(exchangeRatioText({ fromUnits: 4, toUnits: 333 }, 'USD', 'INR')).toBe('4 USD = 333 INR');
  });
});

describe('exchange rate lookup', () => {
  const usdInr = { fromCurrencyCode: 'USD', toCurrencyCode: 'INR', fromUnits: 4, toUnits: 333 };
  const eurUsd = { fromCurrencyCode: 'EUR', toCurrencyCode: 'USD', fromUnits: 25, toUnits: 27 };
  const plain = { twoWay: false, referenceCurrencyCode: null };
  const twoWay = { twoWay: true, referenceCurrencyCode: null };
  const viaUsd = { twoWay: true, referenceCurrencyCode: 'USD' };

  it('reads a pair as entered, and the same currency as one to one', () => {
    expect(resolveExchangeRatio(plain, 'USD', 'INR', [usdInr])).toEqual({ fromUnits: 4, toUnits: 333 });
    expect(resolveExchangeRatio(plain, 'INR', 'INR', [])).toEqual({ fromUnits: 1, toUnits: 1 });
  });

  it('reads the other way round only for a two-way type', () => {
    expect(resolveExchangeRatio(plain, 'INR', 'USD', [usdInr])).toBeNull();
    expect(resolveExchangeRatio(twoWay, 'INR', 'USD', [usdInr])).toEqual({ fromUnits: 333, toUnits: 4 });
  });

  it('works a pair out through the reference currency, exactly', () => {
    // 25 EUR = 27 USD and 4 USD = 333 INR, so 100 EUR = 8,991 INR
    expect(resolveExchangeRatio(viaUsd, 'EUR', 'INR', [usdInr, eurUsd])).toEqual({ fromUnits: 100, toUnits: 8_991 });
    expect(resolveExchangeRatio(viaUsd, 'INR', 'EUR', [usdInr, eurUsd])).toEqual({ fromUnits: 8_991, toUnits: 100 });
    expect(resolveExchangeRatio(viaUsd, 'USD', 'INR', [usdInr, eurUsd])).toEqual({ fromUnits: 4, toUnits: 333 });
  });

  it('says nothing when a currency has no rate against the reference', () => {
    expect(resolveExchangeRatio(viaUsd, 'EUR', 'INR', [usdInr])).toBeNull();
  });

  it('keeps a chained ratio within what a ratio holds', () => {
    const chained = chainedExchangeRatio({ fromUnits: 999_983, toUnits: 1 }, { fromUnits: 999_979, toUnits: 1 });
    expect(chained.fromUnits).toBeLessThanOrEqual(2_147_483_647);
    expect(chained.toUnits).toBeGreaterThanOrEqual(1);
  });
});
