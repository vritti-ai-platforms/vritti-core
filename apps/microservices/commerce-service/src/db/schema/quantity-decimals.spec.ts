import { decimalsMessage, fitsDecimals, overDecimals } from './quantity-decimals';

describe('fitsDecimals', () => {
  it('takes a quantity with as many decimals as the unit has, or fewer', () => {
    expect(fitsDecimals(82.537, 3)).toBe(true);
    expect(fitsDecimals('2.000', 0)).toBe(true);
    expect(fitsDecimals(2.5, 0)).toBe(false);
    expect(fitsDecimals(0.0001, 3)).toBe(false);
  });
});

describe('overDecimals', () => {
  it('names only the fields with too many decimals, skipping empty ones', () => {
    const fields = [
      { field: 'quantity', quantity: 1.25 },
      { field: 'freeQuantity', quantity: 1 },
      { field: 'minimum', quantity: null },
      { field: 'multiple', quantity: undefined },
    ];
    expect(overDecimals(fields, { symbol: 'box', decimals: 0 })).toEqual([
      { field: 'quantity', message: 'Whole box only' },
    ]);
  });
});

describe('decimalsMessage', () => {
  it('counts the decimals in words', () => {
    expect([1, 3].map((decimals) => decimalsMessage('kg', decimals))).toEqual([
      'At most 1 decimal of kg',
      'At most 3 decimals of kg',
    ]);
  });
});
