import Decimal from '@vritti/api-sdk/decimal';
import { ValidationException } from '@vritti/api-sdk/exceptions';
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

// Returns the size entered for a unit in its lowest terms, refusing one that is missing
export function requireSize(size: Partial<UnitSize> | undefined, base: { symbol: string }): UnitSize {
  if (size?.baseUomQty === undefined || size.uomQty === undefined) {
    throw new ValidationException({
      detail: `Say how many ${base.symbol} it comes to.`,
      errors: [{ field: size?.baseUomQty === undefined ? 'baseUomQty' : 'uomQty', message: 'Size is required' }],
    });
  }
  return inLowestTerms({ baseUomQty: size.baseUomQty, uomQty: size.uomQty });
}

// Refuses a size for the first unit of a measure, which becomes the one the others are sized in
export function assertNoSize(name: string, measureName: string, size: Partial<UnitSize>): void {
  if (size.baseUomQty === undefined && size.uomQty === undefined) return;
  throw new ValidationException({
    detail: `${name} is the first unit of ${measureName}, so the others are sized in it. It takes no size itself.`,
    errors: [{ field: 'baseUomQty', message: 'The first unit takes no size' }],
  });
}
