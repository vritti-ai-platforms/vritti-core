import { PriceControlValues } from '@/db/schema';
import { invoiceDifferenceOutcome, receiptOutcome } from './valuation-math';

const average = (price: bigint | null, onHand: number) => ({
  priceControl: PriceControlValues.MOVING_AVERAGE,
  price,
  onHand,
});
const standard = (price: bigint | null, onHand: number) => ({
  priceControl: PriceControlValues.STANDARD,
  price,
  onHand,
});

describe('receiptOutcome', () => {
  it('takes the receipt price when the item was never valued', () => {
    expect(receiptOutcome(average(null, 0), 10, 20500n).priceAfter).toBe(2050n);
    expect(receiptOutcome(standard(null, 0), 10, 20500n).priceAfter).toBe(2050n);
  });

  it('averages the receipt into the stock on hand', () => {
    // 100 on hand at 20.00 + 50 received for 1,300.00 = 3,300.00 over 150
    expect(receiptOutcome(average(2000n, 100), 50, 130000n).priceAfter).toBe(2200n);
  });

  it('rounds the average half up to the minor unit', () => {
    // (3 × 100 + 205) ÷ 5 = 101
    expect(receiptOutcome(average(100n, 3), 2, 205n).priceAfter).toBe(101n);
    // (1 × 100 + 101) ÷ 2 = 100.5
    expect(receiptOutcome(average(100n, 1), 1, 101n).priceAfter).toBe(101n);
  });

  it('takes the receipt price when nothing is on hand', () => {
    expect(receiptOutcome(average(2000n, 0), 4, 10000n).priceAfter).toBe(2500n);
    expect(receiptOutcome(average(2000n, -3), 4, 10000n).priceAfter).toBe(2500n);
  });

  it('keeps fractions of a stock unit exact', () => {
    // 1.5 on hand at 10.00 + 0.5 received for 9.00 = 24.00 over 2
    expect(receiptOutcome(average(1000n, 1.5), 0.5, 900n).priceAfter).toBe(1200n);
  });

  it('keeps the price before when free goods would leave none', () => {
    expect(receiptOutcome(average(null, 0), 5, 0n).priceAfter).toBeNull();
    expect(receiptOutcome(average(2000n, 0), 5, 0n).priceAfter).toBe(2000n);
  });

  it('lowers the average for free goods received into stock', () => {
    expect(receiptOutcome(average(2000n, 10), 10, 0n).priceAfter).toBe(1000n);
  });

  it('keeps a standard price and reports the difference', () => {
    const outcome = receiptOutcome(standard(2000n, 100), 50, 130000n);
    expect(outcome.priceAfter).toBe(2000n);
    expect(outcome.priceDifference).toBe(30000n);
    expect(receiptOutcome(standard(2000n, 100), 50, 90000n).priceDifference).toBe(-10000n);
  });

  it('changes nothing for a receipt of nothing', () => {
    expect(receiptOutcome(average(2000n, 10), 0, 500n)).toEqual({
      priceAfter: 2000n,
      priceDifference: 0n,
      uncoveredDifference: 0n,
    });
  });
});

describe('invoiceDifferenceOutcome', () => {
  it('spreads the covered part over the stock on hand', () => {
    // 100 on hand at 20.00, 500.00 more of which 300.00 is still on hand
    const outcome = invoiceDifferenceOutcome(average(2000n, 100), 50000n, 30000n);
    expect(outcome.priceAfter).toBe(2300n);
    expect(outcome.uncoveredDifference).toBe(20000n);
  });

  it('lowers the price for a credit', () => {
    expect(invoiceDifferenceOutcome(average(2000n, 100), -10000n, -10000n).priceAfter).toBe(1900n);
  });

  it('leaves the whole difference uncovered when nothing is on hand', () => {
    const outcome = invoiceDifferenceOutcome(average(2000n, 0), 50000n, 0n);
    expect(outcome.priceAfter).toBe(2000n);
    expect(outcome.uncoveredDifference).toBe(50000n);
  });

  it('keeps a standard price and reports the whole difference', () => {
    const outcome = invoiceDifferenceOutcome(standard(2000n, 100), 50000n, 30000n);
    expect(outcome.priceAfter).toBe(2000n);
    expect(outcome.priceDifference).toBe(50000n);
    expect(outcome.uncoveredDifference).toBe(0n);
  });

  it('changes nothing for an item never valued', () => {
    expect(invoiceDifferenceOutcome(average(null, 10), 500n, 500n).priceAfter).toBeNull();
  });
});
