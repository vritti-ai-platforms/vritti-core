import Decimal from '@vritti/api-sdk/decimal';
import { type ValuationRunMethod, ValuationRunMethodValues } from '@/db/schema';

// One receipt of an item at a site: how much came in and what it was worth
export interface ReceiptLayer {
  quantity: Decimal.Value;
  value: bigint;
}

// An item's stock at a site as a run finds it; its receipts come latest first
export interface HeldStock {
  onHand: Decimal.Value;
  bookValue: bigint;
  valuationPrice: bigint | null;
  receipts: ReceiptLayer[];
}

export interface RunValue {
  runValue: bigint;
  uncoveredQuantity: Decimal;
}

function toMinor(value: Decimal): bigint {
  return BigInt(value.toFixed(0, Decimal.ROUND_HALF_UP));
}

// What a run's method values an item's stock on hand at
export function runValueOf(method: ValuationRunMethod, stock: HeldStock): RunValue {
  return method === ValuationRunMethodValues.FIFO ? fifoValueOf(stock) : lowestValueOf(stock);
}

// First in, first out: what is on hand is what came in last, so it is valued from the latest receipt back until the
// quantity is covered. Stock no receipt on record covers is valued at the valuation price and reported as uncovered
function fifoValueOf(stock: HeldStock): RunValue {
  let left = Decimal.max(new Decimal(stock.onHand), 0);
  let value = new Decimal(0);
  for (const receipt of stock.receipts) {
    if (left.lte(0)) break;
    const received = new Decimal(receipt.quantity);
    if (received.lte(0)) continue;
    const taken = Decimal.min(left, received);
    value = value.plus(new Decimal(receipt.value.toString()).times(taken).dividedBy(received));
    left = left.minus(taken);
  }
  if (left.gt(0) && stock.valuationPrice !== null) value = value.plus(left.times(stock.valuationPrice.toString()));
  return { runValue: toMinor(value), uncoveredQuantity: left };
}

// Lowest value: the stock is worth the lower of what the books hold it at and what it would cost at the price it was
// last received at; free goods are no price, and an item never received at a price keeps its book value
function lowestValueOf(stock: HeldStock): RunValue {
  const covered = { runValue: stock.bookValue, uncoveredQuantity: new Decimal(0) };
  const last = stock.receipts.find((receipt) => receipt.value > 0n && new Decimal(receipt.quantity).gt(0));
  if (!last) return covered;
  const atLastPrice = toMinor(
    Decimal.max(new Decimal(stock.onHand), 0).times(last.value.toString()).dividedBy(last.quantity),
  );
  return atLastPrice < stock.bookValue ? { ...covered, runValue: atLastPrice } : covered;
}
