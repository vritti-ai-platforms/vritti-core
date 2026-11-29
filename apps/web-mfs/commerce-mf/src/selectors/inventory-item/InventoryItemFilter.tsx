import type { NoAdditionalKeys, SelectorKeys } from '@vritti/quantum-ui/Select';
import {
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import {
  InventoryItemPickerModeValues,
  type InventoryItemSelectSource,
  type InventoryItemUnitFields,
} from '@/schemas/inventory-items';

export type InventoryItemFilterProps<TKeys extends string = never> = SelectorFilterProps<
  InventoryItemUnitFields,
  InventoryItemSelectSource,
  TKeys
>;

const DEFAULTS: SelectorDefaults<InventoryItemUnitFields, InventoryItemSelectSource, NoAdditionalKeys> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name' },
};

// A filter by inventory item with async search
export function InventoryItemFilter<TKeys extends string = never>({
  fieldKeys,
  ...props
}: InventoryItemFilterProps<TKeys>) {
  return (
    <SelectFilter<InventoryItemUnitFields, SelectorKeys<TKeys, NoAdditionalKeys>, InventoryItemSelectSource>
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
