import Decimal from '@vritti/api-sdk/decimal';
import { type PriceControl, PriceControlValues } from '@/db/schema';

// What a stock movement does to an item's valuation price at a site: the price after it, and the part of its value the
// price did not take in
export interface ValuationOutcome {
  priceAfter: bigint | null;
  priceDifference: bigint;
  uncoveredDifference: bigint;
}

export interface ValuationState {
  priceControl: PriceControl;
  price: bigint | null;
  onHand: Decimal.Value;
}

function toMinor(value: Decimal): bigint {
  return BigInt(value.toFixed(0, Decimal.ROUND_HALF_UP));
}

// A price has to be above zero; a movement that would leave none keeps the one before it
function priceOrBefore(price: Decimal, before: bigint | null): bigint | null {
  return price.gt(0) ? toMinor(price) : before;
}

// Receives a quantity at a value. A moving average takes the value in over the stock on hand; a standard price stays
// and the gap between the value and the quantity at that price is the price difference. An item never valued takes the
// receipt's own price either way
export function receiptOutcome(state: ValuationState, quantity: Decimal.Value, value: bigint): ValuationOutcome {
  const received = new Decimal(quantity);
  const receivedValue = new Decimal(value.toString());
  const unchanged = { priceAfter: state.price, priceDifference: 0n, uncoveredDifference: 0n };
  if (received.lte(0)) return unchanged;

  const onHand = Decimal.max(new Decimal(state.onHand), 0);
  if (state.price === null) {
    return { ...unchanged, priceAfter: priceOrBefore(receivedValue.dividedBy(received), null) };
  }
  if (state.priceControl === PriceControlValues.STANDARD) {
    const atStandard = received.times(state.price.toString());
    return { ...unchanged, priceDifference: toMinor(receivedValue.minus(atStandard)) };
  }
  const stockValue = onHand.times(state.price.toString());
  const average = stockValue.plus(receivedValue).dividedBy(onHand.plus(received));
  return { ...unchanged, priceAfter: priceOrBefore(average, state.price) };
}

// Takes in a difference an invoice found against what was received. A moving average takes the part the stock still
// on hand covers; the rest is left uncovered. A standard price stays and the whole difference is a price difference
export function invoiceDifferenceOutcome(state: ValuationState, difference: bigint, covered: bigint): ValuationOutcome {
  const unchanged = { priceAfter: state.price, priceDifference: 0n, uncoveredDifference: 0n };
  if (difference === 0n || state.price === null) return unchanged;
  if (state.priceControl === PriceControlValues.STANDARD) return { ...unchanged, priceDifference: difference };

  const onHand = new Decimal(state.onHand);
  if (onHand.lte(0)) return { ...unchanged, uncoveredDifference: difference };
  const stockValue = onHand.times(state.price.toString());
  const average = stockValue.plus(covered.toString()).dividedBy(onHand);
  return {
    priceAfter: priceOrBefore(average, state.price),
    priceDifference: 0n,
    uncoveredDifference: difference - covered,
  };
}
