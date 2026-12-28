import { amountAtContent, contentInvoiced } from './content-prices';

// Milk that usually holds 38 kg of fat in 1000 kg, at 800.00 for a kilogram of fat
const usual = { uomQty: 38, primaryUomQty: 1000 };

describe('amountAtContent', () => {
  it('prices the goods by what they hold', () => {
    expect(amountAtContent(80_000n, 1000, usual)).toBe(3_040_000n);
    expect(amountAtContent(80_000n, 1, usual)).toBe(3_040n);
  });

  it('charges a richer batch more', () => {
    expect(amountAtContent(80_000n, 1000, { uomQty: 42, primaryUomQty: 1000 })).toBe(3_360_000n);
  });

  it('never rounds the price of one unit on the way to the amount', () => {
    // 805.00 at 37.5 is 30.1875 a kilogram: 30,187.50 for the tonne, not 30,190.00
    expect(amountAtContent(80_500n, 1000, { uomQty: 37.5, primaryUomQty: 1000 })).toBe(3_018_750n);
  });
});

describe('contentInvoiced', () => {
  it("rounds the content to its unit's decimals before pricing it", () => {
    expect(contentInvoiced(80_000n, 333, usual, 3)).toEqual({ contentQty: 12.654, amount: 1_012_320n });
    expect(contentInvoiced(80_000n, 333, usual, 1)).toEqual({ contentQty: 12.7, amount: 1_016_000n });
  });
});
