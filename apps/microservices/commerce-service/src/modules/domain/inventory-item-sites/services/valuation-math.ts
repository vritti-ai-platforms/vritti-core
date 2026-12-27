import Decimal from '@vritti/api-sdk/decimal';
import { type PriceControl, PriceControlValues } from '@/db/schema';

// What a stock movement does to an item's valuation at a site: the price and the total stock value after it, what the
// movement was worth, and the part of its value the stock did not take in
export interface ValuationOutcome {
  priceAfter: bigint | null;
  valueAfter: bigint;
  movedValue: bigint;
  priceDifference: bigint;
  uncoveredDifference: bigint;
}

// An item's valuation at a site before a movement; onHand leaves the movement itself out
export interface ValuationState {
  priceControl: PriceControl;
  valuedPerBatch: boolean;
  price: bigint | null;
  onHand: Decimal.Value;
  stockValue: bigint;
}

function toMinor(value: Decimal): bigint {
  return BigInt(value.toFixed(0, Decimal.ROUND_HALF_UP));
}

// A price has to be above zero; a movement that would leave none keeps the one before it
function priceOrBefore(price: Decimal, before: bigint | null): bigint | null {
  return price.gt(0) ? toMinor(price) : before;
}

function unchangedOf(state: ValuationState): ValuationOutcome {
  return {
    priceAfter: state.price,
    valueAfter: state.stockValue,
    movedValue: 0n,
    priceDifference: 0n,
    uncoveredDifference: 0n,
  };
}

function heldOf(state: ValuationState): Decimal {
  return Decimal.max(new Decimal(state.onHand), 0);
}

// The price a quantity of stock at a value comes to
function priceOf(value: bigint, quantity: Decimal, before: bigint | null): bigint | null {
  return quantity.gt(0) ? priceOrBefore(new Decimal(value.toString()).dividedBy(quantity), before) : before;
}

// What a quantity is worth at a price
export function valueAt(quantity: Decimal.Value, price: bigint): bigint {
  return toMinor(new Decimal(quantity).times(price.toString()));
}

// Receives a quantity at a value. A moving average takes the value into the stock value and the price follows; a
// standard price stays, the stock grows by the quantity at that price and the gap to the value is the price
// difference. An item never valued takes the receipt's own price either way
export function receiptOutcome(state: ValuationState, quantity: Decimal.Value, value: bigint): ValuationOutcome {
  const received = new Decimal(quantity);
  const unchanged = unchangedOf(state);
  if (received.lte(0)) return unchanged;

  const held = heldOf(state);
  const stock = held.plus(received);
  if (state.price === null) {
    const priceAfter = priceOf(value, received, null);
    if (priceAfter === null) return unchanged;
    return { ...unchanged, priceAfter, valueAfter: valueAt(stock, priceAfter), movedValue: value };
  }
  if (state.priceControl === PriceControlValues.STANDARD) {
    const atStandard = valueAt(received, state.price);
    return {
      ...unchanged,
      valueAfter: state.stockValue + atStandard,
      movedValue: atStandard,
      priceDifference: value - atStandard,
    };
  }
  const valueAfter = state.stockValue + value;
  return { ...unchanged, priceAfter: priceOf(valueAfter, stock, state.price), valueAfter, movedValue: value };
}

// Takes a quantity out of stock. It leaves at the valuation price, or at its batches' own cost when the item is valued
// per batch; the last of the stock takes whatever value is left, so none stays behind on an empty shelf
export function issueOutcome(state: ValuationState, quantity: Decimal.Value, batchValue: bigint): ValuationOutcome {
  const issued = new Decimal(quantity);
  const unchanged = unchangedOf(state);
  if (issued.lte(0) || state.price === null) return unchanged;

  const left = heldOf(state).minus(issued);
  const worth = state.valuedPerBatch ? batchValue : valueAt(issued, state.price);
  const movedValue = left.lte(0) || worth > state.stockValue ? state.stockValue : worth;
  const valueAfter = state.stockValue - movedValue;
  return {
    ...unchanged,
    priceAfter: state.valuedPerBatch ? priceOf(valueAfter, left, state.price) : state.price,
    valueAfter,
    movedValue,
  };
}

// Puts back stock that had left: at the valuation price, which leaves the price as it is, or at its batches' own cost
// when the item is valued per batch
export function returnOutcome(state: ValuationState, quantity: Decimal.Value, batchValue: bigint): ValuationOutcome {
  const returned = new Decimal(quantity);
  const unchanged = unchangedOf(state);
  if (returned.lte(0) || state.price === null) return unchanged;

  const stock = heldOf(state).plus(returned);
  const movedValue = state.valuedPerBatch ? batchValue : valueAt(returned, state.price);
  const valueAfter = state.stockValue + movedValue;
  return {
    ...unchanged,
    priceAfter: state.valuedPerBatch ? priceOf(valueAfter, stock, state.price) : state.price,
    valueAfter,
    movedValue,
  };
}

// Takes in a difference found after a receipt — an invoice against what was received, or a charge landed on it. A
// moving average takes the part the stock still on hand covers; the rest is left uncovered. A standard price stays and
// the whole difference is a price difference
export function differenceOutcome(state: ValuationState, difference: bigint, covered: bigint): ValuationOutcome {
  const unchanged = unchangedOf(state);
  if (difference === 0n || state.price === null) return unchanged;
  if (state.priceControl === PriceControlValues.STANDARD) return { ...unchanged, priceDifference: difference };

  const held = heldOf(state);
  if (held.lte(0)) return { ...unchanged, uncoveredDifference: difference };
  const valueAfter = state.stockValue + covered > 0n ? state.stockValue + covered : 0n;
  return {
    ...unchanged,
    priceAfter: priceOf(valueAfter, held, state.price),
    valueAfter,
    movedValue: covered,
    uncoveredDifference: difference - covered,
  };
}
