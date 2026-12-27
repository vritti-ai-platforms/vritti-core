import { ValuationRunMethodValues } from '@/db/schema';
import { runValueOf } from './run-math';

const stock = (onHand: number, bookValue: bigint, receipts: { quantity: number; value: bigint }[]) => ({
  onHand,
  bookValue,
  valuationPrice: 2050n,
  receipts,
});

describe('runValueOf first in, first out', () => {
  it('values the stock on hand from the latest receipt back', () => {
    // 500 at 23.00 came last, 500 at 18.00 before; 700 are left: 500 × 23.00 + 200 × 18.00
    const outcome = runValueOf(
      ValuationRunMethodValues.FIFO,
      stock(700, 1435000n, [
        { quantity: 500, value: 1150000n },
        { quantity: 500, value: 900000n },
      ]),
    );
    expect(outcome.runValue).toBe(1510000n);
    expect(outcome.uncoveredQuantity.toNumber()).toBe(0);
  });

  it('values stock no receipt covers at the valuation price and reports it', () => {
    const outcome = runValueOf(ValuationRunMethodValues.FIFO, stock(150, 300000n, [{ quantity: 100, value: 230000n }]));
    expect(outcome.runValue).toBe(332500n);
    expect(outcome.uncoveredQuantity.toNumber()).toBe(50);
  });

  it('counts free goods as a receipt worth nothing', () => {
    const outcome = runValueOf(
      ValuationRunMethodValues.FIFO,
      stock(15, 20000n, [
        { quantity: 5, value: 0n },
        { quantity: 10, value: 20000n },
      ]),
    );
    expect(outcome.runValue).toBe(20000n);
  });
});

describe('runValueOf lowest value', () => {
  it('marks stock down to the price it was last received at', () => {
    // 100 held at 23.00, last received at 20.00
    const outcome = runValueOf(
      ValuationRunMethodValues.LOWEST_VALUE,
      stock(100, 230000n, [{ quantity: 10, value: 20000n }]),
    );
    expect(outcome.runValue).toBe(200000n);
  });

  it('keeps the book value when the last receipt cost more', () => {
    const outcome = runValueOf(
      ValuationRunMethodValues.LOWEST_VALUE,
      stock(100, 180000n, [{ quantity: 10, value: 23000n }]),
    );
    expect(outcome.runValue).toBe(180000n);
  });

  it('reads past free goods to the last price paid, and keeps the book value when there is none', () => {
    const free = { quantity: 5, value: 0n };
    expect(
      runValueOf(ValuationRunMethodValues.LOWEST_VALUE, stock(100, 230000n, [free, { quantity: 10, value: 20000n }]))
        .runValue,
    ).toBe(200000n);
    expect(runValueOf(ValuationRunMethodValues.LOWEST_VALUE, stock(100, 230000n, [free])).runValue).toBe(230000n);
  });
});
