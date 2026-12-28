import Decimal from '@vritti/api-sdk/decimal';
import { type OrderPaymentStatus, OrderPaymentStatusValues } from '@/db/schema';

export interface OrderLineAmounts {
  subtotal: bigint;
  taxAmount: bigint;
  total: bigint;
}

export interface OrderCharges {
  serviceCharge: bigint;
  deliveryCharge: bigint;
  discountAmount: bigint;
}

export interface OrderTotals {
  subtotal: bigint;
  taxAmount: bigint;
  totalAmount: bigint;
}

// The payment statuses staff may set on an order by hand; the refund statuses follow the gateway's refunds
export const STAFF_PAYMENT_STATUSES: readonly OrderPaymentStatus[] = [
  OrderPaymentStatusValues.UNPAID,
  OrderPaymentStatusValues.PARTIALLY_PAID,
  OrderPaymentStatusValues.PAID,
  OrderPaymentStatusValues.COD,
  OrderPaymentStatusValues.COD_PAID,
];

// Prices one line: the unit price times the quantity, and the tax on that at the rate, each rounded half up to a minor
// unit
export function lineAmounts(unitPrice: bigint, quantity: Decimal.Value, taxRate: number): OrderLineAmounts {
  const subtotal = BigInt(
    new Decimal(unitPrice.toString()).times(quantity).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0),
  );
  const taxAmount = BigInt(
    new Decimal(subtotal.toString()).times(taxRate).dividedBy(100).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0),
  );
  return { subtotal, taxAmount, total: subtotal + taxAmount };
}

// Totals the order from its lines and charges: the lines' subtotals and tax, plus the service and delivery charges,
// less the discount
export function orderTotals(lines: OrderLineAmounts[], charges: OrderCharges): OrderTotals {
  const subtotal = lines.reduce((sum, line) => sum + line.subtotal, 0n);
  const taxAmount = lines.reduce((sum, line) => sum + line.taxAmount, 0n);
  return {
    subtotal,
    taxAmount,
    totalAmount: subtotal + taxAmount + charges.serviceCharge + charges.deliveryCharge - charges.discountAmount,
  };
}

// Returns how many usual pieces a line sold by the piece is charged for when each piece has its own weight: what its
// pieces weigh over what one usually does. A price already paid is never raised, so there it is at most the pieces
export function weighedQuantity(
  pieces: Decimal.Value,
  weight: { actual: Decimal.Value; usualPiece: Decimal.Value },
  paidAhead: boolean,
): Decimal {
  const quantity = new Decimal(weight.actual).dividedBy(weight.usualPiece);
  return paidAhead ? Decimal.min(quantity, pieces) : quantity;
}
