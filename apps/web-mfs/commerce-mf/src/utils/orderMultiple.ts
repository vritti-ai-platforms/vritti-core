import Decimal from '@vritti/quantum-ui/decimal';

// Whether a quantity is a whole number of the supplier's order multiples; a supplier with none sells any quantity
export function isWholeMultiple(quantity: Decimal.Value, orderMultiple: number | null): boolean {
  return orderMultiple === null || new Decimal(quantity).modulo(orderMultiple).isZero();
}

// The quantity rounded up to a whole number of the supplier's order multiples, as the server rounds it
export function roundUpToMultiple(quantity: Decimal.Value, orderMultiple: number | null): Decimal {
  const asked = new Decimal(quantity);
  return orderMultiple === null ? asked : asked.dividedBy(orderMultiple).ceil().times(orderMultiple);
}
