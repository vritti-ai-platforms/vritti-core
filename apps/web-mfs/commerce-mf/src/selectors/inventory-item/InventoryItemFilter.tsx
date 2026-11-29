import type { NoAdditionalKeys, SelectorKeys } from '@vritti/quantum-ui/Select';
import {
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import {
  InventoryItemPickerModeValues,
  type InventoryItemSelectSort,
  type InventoryItemSelectSource,
  type InventoryItemUnitFields,
} from '@/schemas/inventory-items';

export type InventoryItemFilterProps<
  TKeys extends string = never,
  TClearable extends boolean = true,
> = SelectorFilterProps<
  InventoryItemUnitFields,
  TKeys,
  InventoryItemSelectSource,
  NoAdditionalKeys,
  TClearable,
  InventoryItemSelectSort
>;

const DEFAULTS: SelectorDefaults<
  InventoryItemUnitFields,
  NoAdditionalKeys,
  InventoryItemSelectSource,
  InventoryItemSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name' },
};

// A filter by inventory item with async search
export function InventoryItemFilter<TKeys extends string = never, TClearable extends boolean = true>({
  fieldKeys,
  ...props
}: InventoryItemFilterProps<TKeys, TClearable>) {
  return (
    <SelectFilter<
      InventoryItemUnitFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      InventoryItemSelectSource,
      TClearable,
      InventoryItemSelectSort
    >
      name="inventoryItemId"
      label="Inventory Item"
      placeholder="Select inventory item"
      {...selectorFilterProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/inventory-items"
      params={{ mode: InventoryItemPickerModeValues.PLAIN }}
    />
  );
}
InventoryItemFilter.displayName = 'InventoryItemFilter';
InventoryItemFilter.defaultLabel = 'Inventory Item';
InventoryItemFilter.defaultName = 'inventoryItemId';
