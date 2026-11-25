import { type QuantityUnit, unitSize } from '@vritti/quantum-ui/QuantityField';
import { useMemo } from 'react';
import { useInventoryItemUnits } from '@/hooks/organization/inventory-items';

export interface ItemUnits {
  inventoryItemId: string | undefined;
  // The units allowed as given; every unit of the item without them
  uomIds: string[] | undefined;
  // The units a quantity is entered in: those allowed and the primary unit it is held in
  units: QuantityUnit[];
  // Only the units allowed
  allowedUnits: QuantityUnit[];
  primaryUnitId: string;
  displayUnitId: string | undefined;
  // The item's display unit where it is allowed, else the smallest unit allowed
  defaultUnitId: string | undefined;
  allowDecimal: boolean;
  cascade: boolean;
  loading: boolean;
  // One of the units allowed
  unitById: (uomId: string | undefined) => QuantityUnit | undefined;
}

// The units of an item not loaded yet: none, loading
export const NO_ITEM_UNITS: ItemUnits = {
  inventoryItemId: undefined,
  uomIds: undefined,
  units: [],
  allowedUnits: [],
  primaryUnitId: '',
  displayUnitId: undefined,
  defaultUnitId: undefined,
  allowDecimal: false,
  cascade: false,
  loading: true,
  unitById: () => undefined,
};

// An inventory item's units from the API, narrowed to the ones allowed when given (the primary unit kept besides), with
// the unit a quantity reads in until another is picked; ItemQuantityField loads them and reports them to its form
export function useItemUnits(inventoryItemId: string | undefined, uomIds?: string[]): ItemUnits {
  const { data, isLoading } = useInventoryItemUnits(inventoryItemId);
  return useMemo(() => {
    const primaryUnitId = data?.primaryUomId ?? '';
    const isAllowed = (unit: QuantityUnit) => !uomIds || uomIds.includes(unit.id);
    const itemUnits: QuantityUnit[] = (data?.units ?? []).map((unit) => ({
      id: unit.uomId,
      name: unit.name,
      symbol: unit.symbol,
      primaryUomQty: unit.primaryUomQty,
      uomQty: unit.uomQty,
      isPack: unit.isPack,
    }));
    const units = itemUnits.filter((unit) => unit.id === primaryUnitId || isAllowed(unit));
    const allowedUnits = itemUnits.filter(isAllowed);
    const defaultUnit =
      allowedUnits.find((unit) => unit.id === data?.displayUomId) ??
      [...allowedUnits].sort((a, b) => unitSize(a).cmp(unitSize(b)))[0];
    return {
      inventoryItemId,
      uomIds,
      units,
      allowedUnits,
      primaryUnitId,
      displayUnitId: data?.displayUomId,
      defaultUnitId: defaultUnit?.id,
      allowDecimal: data?.primaryUomAllowDecimal ?? false,
      cascade: data?.cascadeUnits ?? false,
      loading: isLoading,
      unitById: (uomId) => allowedUnits.find((unit) => unit.id === uomId),
    };
  }, [inventoryItemId, uomIds, data, isLoading]);
}
