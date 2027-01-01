import Decimal from '@vritti/api-sdk/decimal';
import type { Uom } from '@/db/schema';

// `uomQty` of a unit are worth `baseUomQty` of the unit it is sized in
export type UnitSize = Pick<Uom, 'baseUomQty' | 'uomQty'>;

function greatestCommonDivisor(a: Decimal, b: Decimal): Decimal {
  return b.isZero() ? a : greatestCommonDivisor(b, a.mod(b));
}

// Writes a size in its lowest terms: 10 = 400 is 1 = 40
export function inLowestTerms(size: UnitSize): UnitSize {
  const baseUomQty = new Decimal(size.baseUomQty);
  const uomQty = new Decimal(size.uomQty);
  const divisor = greatestCommonDivisor(baseUomQty, uomQty);
  return { baseUomQty: baseUomQty.dividedBy(divisor).toNumber(), uomQty: uomQty.dividedBy(divisor).toNumber() };
}

// Whether two sizes are the same, however they are written
export function isSameSize(a: UnitSize, b: UnitSize): boolean {
  return new Decimal(a.baseUomQty).times(b.uomQty).eq(new Decimal(b.baseUomQty).times(a.uomQty));
}
