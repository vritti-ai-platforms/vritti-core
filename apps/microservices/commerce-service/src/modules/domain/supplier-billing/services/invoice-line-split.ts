import Decimal from '@vritti/api-sdk/decimal';
import type { SupplierBillingLine } from '@/db/schema';

export interface LineQuantity {
  invoicedQty: number;
  freeQty: number;
}

export type LineAmountsOfPart = Pick<SupplierBillingLine, 'discountAmount' | 'taxAmount' | 'lineTotal'>;

export type LinePart = LineQuantity &
  LineAmountsOfPart & {
    invoicedPrimaryQty: number;
    freePrimaryQty: number;
  };

export type SplittableLine = LineQuantity & LineAmountsOfPart & Pick<SupplierBillingLine, 'unitPrice'>;

// Takes what is open of a quantity from what a line bills: what it charges for first, its free goods after
export function takeOpen(line: LineQuantity, open: Decimal.Value): { taken: LineQuantity; left: LineQuantity } {
  const invoiced = Decimal.min(line.invoicedQty, Decimal.max(0, open));
  const free = Decimal.min(line.freeQty, Decimal.max(0, new Decimal(open).minus(invoiced)));
  return {
    taken: { invoicedQty: invoiced.toNumber(), freeQty: free.toNumber() },
    left: {
      invoicedQty: new Decimal(line.invoicedQty).minus(invoiced).toNumber(),
      freeQty: new Decimal(line.freeQty).minus(free).toNumber(),
    },
  };
}

// Splits a line into parts of the given quantities, which come to the line's own: each part's discount and tax by what
// it charges for, the last taking what rounding leaves, so the parts add up to the line to the minor unit
export function splitLine(line: SplittableLine, parts: LineQuantity[], primaryPerUnit: Decimal): LinePart[] {
  let discountLeft = line.discountAmount;
  let taxLeft = line.taxAmount;
  let totalLeft = line.lineTotal;
  return parts.map((part, index) => {
    const isLast = index === parts.length - 1;
    const share = (amount: bigint) =>
      line.invoicedQty === 0
        ? 0n
        : BigInt(
            new Decimal(amount.toString())
              .times(part.invoicedQty)
              .div(line.invoicedQty)
              .toFixed(0, Decimal.ROUND_HALF_UP),
          );
    const discountAmount = isLast ? discountLeft : share(line.discountAmount);
    const taxAmount = isLast ? taxLeft : share(line.taxAmount);
    const gross = BigInt(
      new Decimal(line.unitPrice.toString()).times(part.invoicedQty).toFixed(0, Decimal.ROUND_HALF_UP),
    );
    const lineTotal = isLast ? totalLeft : gross - discountAmount + taxAmount;
    discountLeft -= discountAmount;
    taxLeft -= taxAmount;
    totalLeft -= lineTotal;
    const primaryOf = (quantity: number) =>
      primaryPerUnit.times(quantity).toDecimalPlaces(3, Decimal.ROUND_HALF_UP).toNumber();
    return {
      ...part,
      invoicedPrimaryQty: primaryOf(part.invoicedQty),
      freePrimaryQty: primaryOf(part.freeQty),
      discountAmount,
      taxAmount,
      lineTotal,
    };
  });
}
