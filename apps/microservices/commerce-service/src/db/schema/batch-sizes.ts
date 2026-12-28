import Decimal from '@vritti/api-sdk/decimal';

// So many of a unit come to so many of the item's stock unit: 10 wheels = 103.045 kg, 38 kg fat = 1000 kg milk
export interface BatchSize {
  uomQty: Decimal.Value;
  primaryUomQty: Decimal.Value;
}

// What a batch holds in one place: its stock-unit quantity and its pieces
export interface HeldPieces {
  quantity: Decimal.Value;
  pieces: Decimal.Value;
}

// Returns how many stock units one of the unit comes to
export function stockUnitsPerPiece(size: BatchSize): Decimal {
  return new Decimal(size.primaryUomQty).dividedBy(size.uomQty);
}

// Returns how far a batch's size is from the item's usual one, in percent of the usual one, always positive
export function batchSizeDifference(batch: BatchSize, usual: BatchSize): Decimal {
  // Cross-multiplied so that a usual size such as 38 = 1000 is never rounded on the way
  const batchSide = new Decimal(batch.primaryUomQty).times(usual.uomQty);
  const usualSide = new Decimal(usual.primaryUomQty).times(batch.uomQty);
  return batchSide.minus(usualSide).abs().times(100).dividedBy(usualSide);
}

// Whether a batch's size is within the difference the item allows; no allowed difference takes any size
export function isBatchSizeAllowed(batch: BatchSize, usual: BatchSize, tolerancePercent: number | null): boolean {
  return tolerancePercent === null || batchSizeDifference(batch, usual).lte(tolerancePercent);
}

// Whether two sizes of a batch are the same, however many pieces each was measured on
export function sameBatchSize(a: BatchSize, b: BatchSize): boolean {
  return new Decimal(a.primaryUomQty).times(b.uomQty).eq(new Decimal(b.primaryUomQty).times(a.uomQty));
}

// Returns what pieces of a batch come to in the stock unit at its decimals. Taking every piece held takes all that is
// left, so rounding never leaves a quantity with no pieces
export function quantityOfPieces(
  pieces: Decimal.Value,
  size: BatchSize,
  stockDecimals: number,
  held?: HeldPieces,
): Decimal {
  if (held && new Decimal(pieces).gte(held.pieces)) return new Decimal(held.quantity);
  const quantity = new Decimal(pieces)
    .times(size.primaryUomQty)
    .dividedBy(size.uomQty)
    .toDecimalPlaces(stockDecimals, Decimal.ROUND_HALF_UP);
  return held ? Decimal.min(quantity, held.quantity) : quantity;
}

// Returns how much of the content a stock-unit quantity of the batch holds: 1000 kg of milk at 38 = 1000 holds 38 kg fat
export function contentOfQuantity(quantity: Decimal.Value, size: BatchSize, contentDecimals: number): Decimal {
  return new Decimal(quantity)
    .times(size.uomQty)
    .dividedBy(size.primaryUomQty)
    .toDecimalPlaces(contentDecimals, Decimal.ROUND_HALF_UP);
}

// Returns what to take of a quant for an amount still needed — pieces for one counted in them, else its quantity — with
// how much of that amount it covers. The quant's own weight per piece is used, and its last piece takes what is left
export function takeOfQuant(
  quant: { quantity: Decimal.Value; packQty: number | null },
  needed: Decimal.Value,
  stockDecimals: number,
): { quantity: Decimal; pieces: number | undefined; counted: Decimal } {
  if (quant.packQty === null) {
    const quantity = Decimal.min(needed, quant.quantity);
    return { quantity, pieces: undefined, counted: quantity };
  }
  const pieces = Decimal.min(needed, quant.packQty);
  if (pieces.lte(0)) return { quantity: new Decimal(0), pieces: 0, counted: new Decimal(0) };
  const quantity = quantityOfPieces(pieces, { uomQty: quant.packQty, primaryUomQty: quant.quantity }, stockDecimals, {
    quantity: quant.quantity,
    pieces: quant.packQty,
  });
  return { quantity, pieces: pieces.toNumber(), counted: pieces };
}
