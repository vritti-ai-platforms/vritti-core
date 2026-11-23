import Decimal from '@vritti/quantum-ui/decimal';
import { type QuantityUnit, takesDecimals, unitSize } from '@vritti/quantum-ui/QuantityField';
import { useMemo } from 'react';
import { useInventoryItemSupplierUomIds, useInventoryItemUnits } from '@/hooks/organization/inventory-items';
import { type AllocationUnitRules, toOrderingQty } from '@/schemas/purchases';

interface AllocationUnitsOptions {
  inventoryItemId: string;
  supplierId: string | undefined;
  supplierItemsRequired: boolean;
  keptUomId?: string;
}

export interface AllocationUnits {
  rules: AllocationUnitRules;
  orderableUnits: QuantityUnit[];
  itemUnits: QuantityUnit[];
  displayUnitId: string | undefined;
  defaultUnitId: string | undefined;
  allowDecimal: boolean;
  cascade: boolean;
  loading: boolean;
  awaitingSupplier: boolean;
}

interface AllocationCapsOptions {
  uomId: string | undefined;
  primaryQty: number | undefined;
  neededPrimaryQty: number;
  otherPrimaryQty: number;
}

export interface AllocationCaps {
  anchor: QuantityUnit | undefined;
  uomQty: number | undefined;
  maxQty: number;
  fillPrimaryQty: number | undefined;
}

// Loads the units an allocation of the item is entered in — only those the supplier sells it in (and the primary unit the
// quantity is held in) where the site's rules require supplier items, waiting for the supplier there — the ones of them
// it may be ordered in, every unit of the item whoever supplies it, and the unit it reads in until another is picked: the
// item's display unit, else the smallest unit it can be ordered in
export function useAllocationUnits({
  inventoryItemId,
  supplierId,
  supplierItemsRequired,
  keptUomId,
}: AllocationUnitsOptions): AllocationUnits {
  const unitsQuery = useInventoryItemUnits(inventoryItemId);
  const soldQuery = useInventoryItemSupplierUomIds(inventoryItemId, supplierItemsRequired ? supplierId : undefined);
  const data = unitsQuery.data;
  const sold = soldQuery.data;

  return useMemo(() => {
    const soldUomIds = supplierItemsRequired ? [...(sold ?? []), ...(keptUomId ? [keptUomId] : [])] : undefined;
    const primaryUnitId = data?.primaryUomId ?? '';
    const itemUnits: QuantityUnit[] = (data?.units ?? []).map((unit) => ({ ...unit, id: unit.uomId }));
    const units = itemUnits.filter(
      (unit) => !soldUomIds || unit.id === primaryUnitId || soldUomIds.includes(unit.id),
    );
    const orderable = soldUomIds ? units.filter((unit) => soldUomIds.includes(unit.id)) : units;
    const defaultUnit =
      orderable.find((unit) => unit.id === data?.displayUomId) ??
      [...orderable].sort((a, b) => unitSize(a).cmp(unitSize(b)))[0];
    return {
      rules: { units, primaryUnitId, soldUomIds },
      orderableUnits: orderable,
      itemUnits,
      displayUnitId: data?.displayUomId,
      defaultUnitId: defaultUnit?.id,
      allowDecimal: data?.primaryUomAllowDecimal ?? false,
      cascade: data?.cascadeUnits ?? false,
      loading: unitsQuery.isLoading || soldQuery.isLoading,
      awaitingSupplier: supplierItemsRequired && !sold,
    };
  }, [data, sold, supplierItemsRequired, keptUomId, unitsQuery.isLoading, soldQuery.isLoading]);
}

// Works out what an allocation may take in the unit it reads in: the most of that unit that reaches what the item still
// needs beyond its other allocations — whole units for a pack, exact where the unit takes decimals — the primary
// quantity that fills it, and the entered quantity in that unit
export function allocationCaps(
  units: AllocationUnits,
  { uomId, primaryQty, neededPrimaryQty, otherPrimaryQty }: AllocationCapsOptions,
): AllocationCaps {
  const anchor = units.rules.units.find((unit) => unit.id === (uomId ?? units.defaultUnitId));
  if (!anchor) return { anchor, uomQty: undefined, maxQty: 0, fillPrimaryQty: undefined };
  const left = Decimal.max(0, new Decimal(neededPrimaryQty).minus(otherPrimaryQty));
  const size = unitSize(anchor);
  const exact = takesDecimals(anchor, units.rules.primaryUnitId, units.allowDecimal);
  const max = exact ? left.div(size).toDecimalPlaces(3, Decimal.ROUND_UP) : left.div(size).ceil();
  return {
    anchor,
    uomQty: primaryQty == null ? undefined : toOrderingQty(primaryQty, anchor.id, units.rules.units),
    maxQty: max.toNumber(),
    fillPrimaryQty: left.isZero() ? undefined : (exact ? left : max.times(size)).toDecimalPlaces(3).toNumber(),
  };
}
