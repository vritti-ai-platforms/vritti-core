import { PriceControlValues } from '@/db/schema';
import { differenceOutcome, issueOutcome, receiptOutcome, returnOutcome, valueAt } from './valuation-math';

// An item's valuation whose stock value is what it holds at its price
const stateOf = (priceControl: 'MOVING_AVERAGE' | 'STANDARD', price: bigint | null, onHand: number) => ({
  priceControl,
  valuedPerBatch: false,
  price,
  onHand,
  stockValue: price === null || onHand <= 0 ? 0n : valueAt(onHand, price),
});
const average = (price: bigint | null, onHand: number) => stateOf(PriceControlValues.MOVING_AVERAGE, price, onHand);
const standard = (price: bigint | null, onHand: number) => stateOf(PriceControlValues.STANDARD, price, onHand);
const perBatch = (price: bigint, onHand: number, stockValue: bigint) => ({
  ...average(price, onHand),
  valuedPerBatch: true,
  stockValue,
});

describe('receiptOutcome', () => {
  it('takes the receipt price when the item was never valued', () => {
    expect(receiptOutcome(average(null, 0), 10, 20500n).priceAfter).toBe(2050n);
    expect(receiptOutcome(standard(null, 0), 10, 20500n).priceAfter).toBe(2050n);
  });

  it('averages the receipt into the stock on hand', () => {
    // 100 on hand at 20.00 + 50 received for 1,300.00 = 3,300.00 over 150
    const outcome = receiptOutcome(average(2000n, 100), 50, 130000n);
    expect(outcome.priceAfter).toBe(2200n);
    expect(outcome.valueAfter).toBe(330000n);
  });

  it('works the price out of the stock value, not of the rounded price before', () => {
    // 3 on hand worth 10.00 (3.33 each) + 3 received for 10.00 = 20.00 over 6
    const outcome = receiptOutcome({ ...average(333n, 3), stockValue: 1000n }, 3, 1000n);
    expect(outcome.valueAfter).toBe(2000n);
    expect(outcome.priceAfter).toBe(333n);
  });

  it('grows a standard-priced stock by the quantity at the standard price', () => {
    expect(receiptOutcome(standard(2000n, 100), 50, 130000n).valueAfter).toBe(300000n);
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
      valueAfter: 20000n,
      movedValue: 0n,
      priceDifference: 0n,
      uncoveredDifference: 0n,
    });
  });
});

describe('differenceOutcome', () => {
  it('spreads the covered part over the stock on hand', () => {
    // 100 on hand at 20.00, 500.00 more of which 300.00 is still on hand
    const outcome = differenceOutcome(average(2000n, 100), 50000n, 30000n);
    expect(outcome.priceAfter).toBe(2300n);
    expect(outcome.uncoveredDifference).toBe(20000n);
  });

  it('lowers the price for a credit', () => {
    expect(differenceOutcome(average(2000n, 100), -10000n, -10000n).priceAfter).toBe(1900n);
  });

  it('leaves the whole difference uncovered when nothing is on hand', () => {
    const outcome = differenceOutcome(average(2000n, 0), 50000n, 0n);
    expect(outcome.priceAfter).toBe(2000n);
    expect(outcome.uncoveredDifference).toBe(50000n);
  });

  it('keeps a standard price and reports the whole difference', () => {
    const outcome = differenceOutcome(standard(2000n, 100), 50000n, 30000n);
    expect(outcome.priceAfter).toBe(2000n);
    expect(outcome.priceDifference).toBe(50000n);
    expect(outcome.uncoveredDifference).toBe(0n);
  });

  it('changes nothing for an item never valued', () => {
    expect(differenceOutcome(average(null, 10), 500n, 500n).priceAfter).toBeNull();
  });
});

describe('issueOutcome', () => {
  it('takes stock out at the valuation price and leaves the price as it is', () => {
    // 150 on hand at 22.00, 30 leave
    const outcome = issueOutcome(average(2200n, 150), 30, 78000n);
    expect(outcome.movedValue).toBe(66000n);
    expect(outcome.valueAfter).toBe(264000n);
    expect(outcome.priceAfter).toBe(2200n);
  });

  it('takes the whole stock value with the last of the stock', () => {
    const outcome = issueOutcome({ ...average(333n, 3), stockValue: 1000n }, 3, 999n);
    expect(outcome.movedValue).toBe(1000n);
    expect(outcome.valueAfter).toBe(0n);
    expect(outcome.priceAfter).toBe(333n);
  });

  it('never takes more than the stock is worth', () => {
    expect(issueOutcome({ ...average(2000n, 10), stockValue: 5000n }, 4, 0n).movedValue).toBe(5000n);
  });

  it('takes a batch out at its own cost when the item is valued per batch', () => {
    // 1 at 18.00 and 1 at 23.00 on hand; the 23.00 one leaves
    const outcome = issueOutcome(perBatch(2050n, 2, 4100n), 1, 2300n);
    expect(outcome.movedValue).toBe(2300n);
    expect(outcome.valueAfter).toBe(1800n);
    expect(outcome.priceAfter).toBe(1800n);
  });

  it('changes nothing for an item never valued', () => {
    expect(issueOutcome(average(null, 10), 4, 800n).movedValue).toBe(0n);
  });
});

describe('returnOutcome', () => {
  it('puts stock back at the valuation price', () => {
    const outcome = returnOutcome(average(2200n, 120), 30, 78000n);
    expect(outcome.movedValue).toBe(66000n);
    expect(outcome.valueAfter).toBe(330000n);
    expect(outcome.priceAfter).toBe(2200n);
  });

  it('puts a batch back at its own cost when the item is valued per batch', () => {
    const outcome = returnOutcome(perBatch(1800n, 1, 1800n), 1, 2300n);
    expect(outcome.valueAfter).toBe(4100n);
    expect(outcome.priceAfter).toBe(2050n);
  });
});
