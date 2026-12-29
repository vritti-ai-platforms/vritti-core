import Decimal from '@vritti/api-sdk/decimal';
import { splitLine, takeOpen } from './invoice-line-split';

const one = new Decimal(1);

describe('takeOpen', () => {
  it('takes what is charged for first and free goods after, leaving what has not come', () => {
    expect(takeOpen({ invoicedQty: 1310, freeQty: 0 }, 1300)).toEqual({
      taken: { invoicedQty: 1300, freeQty: 0 },
      left: { invoicedQty: 10, freeQty: 0 },
    });
    expect(takeOpen({ invoicedQty: 828, freeQty: 92 }, 900)).toEqual({
      taken: { invoicedQty: 828, freeQty: 72 },
      left: { invoicedQty: 0, freeQty: 20 },
    });
  });

  it('takes nothing when nothing is open', () => {
    expect(takeOpen({ invoicedQty: 10, freeQty: 1 }, 0).left).toEqual({ invoicedQty: 10, freeQty: 1 });
  });
});

describe('splitLine', () => {
  it('shares the discount and tax by what each part charges for and adds up to the line', () => {
    // 1310 at 18.80 with 5% tax: 24,628.00 + 1,231.40
    const line = {
      invoicedQty: 1310,
      freeQty: 0,
      unitPrice: 1880n,
      discountAmount: 0n,
      taxAmount: 123140n,
      lineTotal: 2585940n,
    };
    const [received, awaiting] = splitLine(
      line,
      [
        { invoicedQty: 1300, freeQty: 0 },
        { invoicedQty: 10, freeQty: 0 },
      ],
      one,
    );
    expect(received).toMatchObject({ taxAmount: 122200n, lineTotal: 2566200n });
    expect(awaiting).toMatchObject({ taxAmount: 940n, lineTotal: 19740n });
  });

  it('gives what rounding leaves to the last part', () => {
    const line = {
      invoicedQty: 3,
      freeQty: 0,
      unitPrice: 100n,
      discountAmount: 0n,
      taxAmount: 10n,
      lineTotal: 310n,
    };
    const parts = splitLine(
      line,
      [1, 1, 1].map((invoicedQty) => ({ invoicedQty, freeQty: 0 })),
      one,
    );
    expect(parts.map((part) => part.taxAmount)).toEqual([3n, 3n, 4n]);
    expect(parts.reduce((total, part) => total + part.lineTotal, 0n)).toBe(310n);
  });

  it('charges nothing for a part of free goods alone', () => {
    const line = {
      invoicedQty: 9,
      freeQty: 1,
      unitPrice: 100n,
      discountAmount: 0n,
      taxAmount: 45n,
      lineTotal: 945n,
    };
    const parts = splitLine(
      line,
      [
        { invoicedQty: 9, freeQty: 0 },
        { invoicedQty: 0, freeQty: 1 },
      ],
      new Decimal(10),
    );
    expect(parts[0]).toMatchObject({ lineTotal: 945n, invoicedPrimaryQty: 90 });
    expect(parts[1]).toMatchObject({ lineTotal: 0n, taxAmount: 0n, freePrimaryQty: 10 });
  });
});
