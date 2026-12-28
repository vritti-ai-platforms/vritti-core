import Decimal from '@vritti/api-sdk/decimal';
import { takeOfQuant } from '@/db/schema';

// Stock in the item's stock unit, with how many pieces it is for an item counted in pieces of its own weight
export interface StockAmount {
  quantity: number;
  packQty: number | null;
}

// What an amount is planned and packed by: its pieces when counted in them, else its quantity
export function countedOf(amount: StockAmount): Decimal {
  return new Decimal(amount.packQty === null ? amount.quantity : amount.packQty);
}

// Returns the part of an amount that so many pieces, or so much of its quantity, comes to
export function partOf(amount: StockAmount, counted: Decimal.Value, stockDecimals: number): StockAmount {
  const { quantity, pieces } = takeOfQuant(amount, counted, stockDecimals);
  return { quantity: quantity.toNumber(), packQty: pieces === undefined ? null : pieces };
}

// Returns what is left of an amount once a part of it is taken
export function restOf(amount: StockAmount, part: StockAmount): StockAmount {
  return {
    quantity: new Decimal(amount.quantity).minus(part.quantity).toNumber(),
    packQty: amount.packQty === null || part.packQty === null ? null : amount.packQty - part.packQty,
  };
}

// Returns an amount's pieces as they move into (1) or out of (-1) a quant, none for stock not counted in pieces
export function movedPieces(amount: StockAmount, sign: 1 | -1): number | undefined {
  return amount.packQty === null ? undefined : amount.packQty * sign;
}

// Returns the pieces of several amounts of one item together, null for stock not counted in pieces
export function piecesTogether(amounts: { packQty: number | null }[]): number | null {
  return amounts.reduce<number | null>(
    (total, { packQty }) => (packQty === null ? total : (total === null ? 0 : total) + packQty),
    null,
  );
}
