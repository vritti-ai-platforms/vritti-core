import { isWholeMultiple, orderableQuantity, roundUpToMultiple } from './order-multiples';

describe('order multiples', () => {
  it('knows a whole number of multiples, any quantity being one without a multiple', () => {
    expect(isWholeMultiple(80, 40)).toBe(true);
    expect(isWholeMultiple(41, 40)).toBe(false);
    expect(isWholeMultiple('0.3', 0.1)).toBe(true);
    expect(isWholeMultiple(41, null)).toBe(true);
  });

  it('rounds up to the next multiple', () => {
    expect(roundUpToMultiple(41, 40).toString()).toBe('80');
    expect(roundUpToMultiple(80, 40).toString()).toBe('80');
    expect(roundUpToMultiple(41, null).toString()).toBe('41');
  });

  it('covers the need with the minimum order at least', () => {
    expect(orderableQuantity(10, { minOrderQuantity: 50, orderMultiple: 40 }).toString()).toBe('80');
    expect(orderableQuantity(10, { minOrderQuantity: 50, orderMultiple: null }).toString()).toBe('50');
    expect(orderableQuantity(130, { minOrderQuantity: 50, orderMultiple: 40 }).toString()).toBe('160');
  });
});
