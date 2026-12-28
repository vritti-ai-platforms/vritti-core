import Decimal from '@vritti/quantum-ui/decimal';
import { type QuantityUnit, unitSize } from '@vritti/quantum-ui/QuantityField';
import type { ItemUnits } from '@/components/inventory-items/useItemUnits';
import {
  type AllocationLimit,
  type AllocationSchemeInput,
  allocationMax,
  type PurchaseItemOrderMultiple,
} from '@/schemas/purchases';
import { computeFreeQty } from '@/utils/freeQty';

interface AllocationCapsOptions {
  uomId: string | undefined;
  primaryQty: number | undefined;
  // What bounds the allocation, from allocationLimit
  limit: AllocationLimit;
  // The scheme being entered, whose free goods count toward the need
  scheme: AllocationSchemeInput;
}

export interface AllocationCaps {
  anchor: QuantityUnit | undefined;
  // The quantity entered, in that unit
  uomQty: number | undefined;
  maxQty: number;
  maxPrimaryQty: number | undefined;
  fillPrimaryQty: number | undefined;
  // The free goods the scheme brings on the entered quantity, in the primary unit
  freePrimaryQty: number;
}

// Works out what an allocation may take in the unit it reads in: the most of that unit whose paid quantity and the free
// goods its scheme brings reach what the item still needs beyond its other allocations — whole units for a pack, at the
// decimals the unit takes otherwise, up to the supplier's next order multiple — in that unit and the primary unit, the primary quantity that fills it, the entered
// quantity in that unit and the free goods it brings
export function allocationCaps(
  units: ItemUnits,
  { uomId, primaryQty, limit, scheme }: AllocationCapsOptions,
): AllocationCaps {
  const anchor = units.unitById(uomId ?? units.defaultUnitId);
  if (!anchor) {
    return {
      anchor,
      uomQty: undefined,
      maxQty: 0,
      maxPrimaryQty: undefined,
      fillPrimaryQty: undefined,
      freePrimaryQty: 0,
    };
  }
  const max = allocationMax(anchor, units.primaryUnitId, limit, scheme);
  const uomQty =
    primaryQty == null ? undefined : new Decimal(primaryQty).div(unitSize(anchor)).toDecimalPlaces(3).toNumber();
  const freeQty = computeFreeQty(uomQty, scheme.schemeBuyQty, scheme.schemeFreeQty, scheme.hasScheme);
  return {
    anchor,
    uomQty,
    maxQty: max.qty.toNumber(),
    maxPrimaryQty: max.primaryQty,
    fillPrimaryQty: max.qty.isZero() ? undefined : max.primaryQty,
    freePrimaryQty: new Decimal(freeQty).times(unitSize(anchor)).toDecimalPlaces(3).toNumber(),
  };
}

// What bounds an allocation of the item: what it still needs beyond what its other allocations cover, free goods
// included, and the step its supplier sells each unit in — for the form's schema and its caps alike
export function allocationLimit(
  neededPrimaryQty: number,
  otherPrimaryQty: number,
  orderMultiples: PurchaseItemOrderMultiple[] | undefined,
): AllocationLimit {
  return {
    leftPrimaryQty: Decimal.max(0, new Decimal(neededPrimaryQty).minus(otherPrimaryQty)).toNumber(),
    orderMultiples: orderMultiples ?? [],
  };
}

// A free-goods scheme: buy so many of a unit, get so many of it free
export interface FreeGoodsScheme {
  buyQty: number;
  freeQty: number;
}

// A free-goods scheme counted in one unit, counted in another: 5+1 strip of 15 tab reads 75+15 tab. Null when it does
// not come to whole units there (5+1 strip in boxes of 10 strip) or either unit is unknown, so the caller clears it
export function schemeInUnit(
  scheme: { buyQty: number | null | undefined; freeQty: number | null | undefined },
  from: QuantityUnit | undefined,
  to: QuantityUnit | undefined,
): FreeGoodsScheme | null {
  if (!from || !to || !scheme.buyQty || !scheme.freeQty) return null;
  const ratio = new Decimal(unitSize(from)).dividedBy(unitSize(to));
  const buyQty = ratio.times(scheme.buyQty);
  const freeQty = ratio.times(scheme.freeQty);
  if (!buyQty.isInteger() || !freeQty.isInteger() || buyQty.lte(0) || freeQty.lte(0)) return null;
  return { buyQty: buyQty.toNumber(), freeQty: freeQty.toNumber() };
}
