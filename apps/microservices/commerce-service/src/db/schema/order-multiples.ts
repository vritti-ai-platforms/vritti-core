import Decimal from '@vritti/api-sdk/decimal';

// The least a supplier sells per order and the step it sells in, in the supplier item's unit; null sets no limit
export type OrderQuantityTerms = { minOrderQuantity: number | null; orderMultiple: number | null };

// Whether a quantity is a whole number of the supplier's order multiples
export function isWholeMultiple(quantity: Decimal.Value, orderMultiple: number | null): boolean {
  return orderMultiple === null || new Decimal(quantity).modulo(orderMultiple).isZero();
}

// The quantity rounded up to a whole number of the supplier's order multiples
export function roundUpToMultiple(quantity: Decimal.Value, orderMultiple: number | null): Decimal {
  const asked = new Decimal(quantity);
  return orderMultiple === null ? asked : asked.dividedBy(orderMultiple).ceil().times(orderMultiple);
}

// The least quantity the supplier takes that covers what is needed: its minimum order at least, rounded up to a whole
// number of its order multiples
export function orderableQuantity(needed: Decimal.Value, terms: OrderQuantityTerms): Decimal {
  return roundUpToMultiple(Decimal.max(needed, terms.minOrderQuantity ?? 0), terms.orderMultiple);
}
