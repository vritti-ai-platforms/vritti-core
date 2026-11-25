import Decimal from '@vritti/quantum-ui/decimal';

// Display-only mirror of backend computeFreeQty; previews the derived free_qty in the form.
export function computeFreeQty(
  orderedQty: number | null | undefined,
  buyQty: number | null | undefined,
  freeQty: number | null | undefined,
  hasScheme: boolean | null | undefined,
): number {
  if (!hasScheme || !buyQty || buyQty <= 0 || !freeQty || freeQty <= 0 || !orderedQty || orderedQty <= 0) return 0;
  return new Decimal(orderedQty).dividedToIntegerBy(buyQty).times(freeQty).toNumber();
}

// Display mirror of backend paidQtyToCover: the smallest paid quantity, in the scheme's unit, whose paid plus free
// quantity reaches what is wanted — whole units unless exact. A slab scheme brings its free block only with each complete
// buy block, so wanting part of a free block still pays for the whole buy block before it (10+2 wanting 11 pays 10)
export function paidQtyToCover(
  wantedQty: Decimal.Value,
  buyQty: number | null | undefined,
  freeQty: number | null | undefined,
  hasScheme: boolean | null | undefined,
  exact = false,
): Decimal {
  const wanted = Decimal.max(new Decimal(wantedQty), 0);
  const round = (qty: Decimal) => (exact ? qty.toDecimalPlaces(3, Decimal.ROUND_UP) : qty.ceil());
  if (!hasScheme || !buyQty || buyQty <= 0 || !freeQty || freeQty <= 0) return round(wanted);
  const block = new Decimal(buyQty).plus(freeQty);
  const blocks = wanted.dividedToIntegerBy(block);
  const rest = wanted.minus(blocks.times(block));
  const paidForBlocks = blocks.times(buyQty);
  if (rest.isZero()) return paidForBlocks;
  return paidForBlocks.plus(rest.lte(buyQty) ? Decimal.min(round(rest), buyQty) : new Decimal(buyQty));
}
