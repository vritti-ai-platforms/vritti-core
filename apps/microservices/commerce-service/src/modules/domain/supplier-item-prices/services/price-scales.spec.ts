import { storedScales, unitPriceAt, unitPriceRange } from './price-scales';

// 10.00 a strip, 9.00 from 100 strips, 8.50 from 500
const price = {
  unitPrice: 1000n,
  contentUnitPrice: null,
  scales: [
    { fromQty: 100, unitPrice: '900', contentUnitPrice: null },
    { fromQty: 500, unitPrice: '850', contentUnitPrice: null },
  ],
};

describe('unitPriceAt', () => {
  it('charges the price itself below the first break', () => {
    expect(unitPriceAt(price, 99.999)).toBe(1000n);
  });

  it('charges the highest break the quantity reaches, from exactly its quantity', () => {
    expect(unitPriceAt(price, 100)).toBe(900n);
    expect(unitPriceAt(price, 499)).toBe(900n);
    expect(unitPriceAt(price, 5000)).toBe(850n);
  });

  it('charges a price with no breaks the same at any quantity', () => {
    expect(unitPriceAt({ unitPrice: 1000n, contentUnitPrice: null, scales: [] }, 5000)).toBe(1000n);
  });
});

describe('unitPriceRange', () => {
  it('spans the price and its breaks', () => {
    expect(unitPriceRange(price)).toEqual({ lowest: 850n, highest: 1000n });
    expect(unitPriceRange({ unitPrice: 1000n, contentUnitPrice: null, scales: [] })).toEqual({
      lowest: 1000n,
      highest: 1000n,
    });
  });
});

describe('storedScales', () => {
  it('keeps the breaks lowest quantity first, in minor units', () => {
    const { scales, errors } = storedScales(
      [
        { fromQty: 500, unitPrice: { currency: 'INR', value: '8.50' } },
        { fromQty: 100, unitPrice: { currency: 'INR', value: '9.00' } },
      ],
      'INR',
    );
    expect(errors).toEqual([]);
    expect(scales).toEqual(price.scales);
  });

  it('names a break in another currency, at no quantity, at no price, or starting where another does', () => {
    const { errors } = storedScales(
      [
        { fromQty: 100, unitPrice: { currency: 'USD', value: '9.00' } },
        { fromQty: 0, unitPrice: { currency: 'INR', value: '9.00' } },
        { fromQty: 200, unitPrice: { currency: 'INR', value: '0' } },
        { fromQty: 300, unitPrice: { currency: 'INR', value: '8.00' } },
        { fromQty: 300, unitPrice: { currency: 'INR', value: '7.00' } },
      ],
      'INR',
    );
    expect(errors.map((error) => error.field)).toEqual([
      'scales.0.unitPrice',
      'scales.1.fromQty',
      'scales.2.unitPrice',
      'scales.4.fromQty',
    ]);
  });
});
