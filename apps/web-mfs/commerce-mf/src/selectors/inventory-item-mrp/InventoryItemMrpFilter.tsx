import type { SelectorKeys } from '@vritti/quantum-ui/Select';
import { SelectFilter, type SelectorFilterProps, selectorFilterProps } from '@vritti/quantum-ui/Select';
import {
  InventoryItemMrpPickerModeValues,
  type InventoryItemMrpSelectFields,
  type InventoryItemMrpSelectSort,
  type InventoryItemMrpSelectSource,
} from '@/schemas/inventory-item-mrp';
import { MRP_ADDITIONAL_KEYS, MRP_DEFAULTS } from './InventoryItemMrpSelector';

export type InventoryItemMrpFilterProps<
  TKeys extends string = never,
  TClearable extends boolean = true,
> = SelectorFilterProps<
  InventoryItemMrpSelectFields,
  TKeys,
  InventoryItemMrpSelectSource,
  typeof MRP_ADDITIONAL_KEYS,
  TClearable,
  InventoryItemMrpSelectSort
> & {
  inventoryItemId: string;
};

// A filter by an inventory item's MRPs, each read as its amount in its currency per its pack unit
export function InventoryItemMrpFilter<TKeys extends string = never, TClearable extends boolean = true>({
  inventoryItemId,
  fieldKeys,
  ...props
}: InventoryItemMrpFilterProps<TKeys, TClearable>) {
  return (
    <SelectFilter<
      InventoryItemMrpSelectFields,
      SelectorKeys<TKeys, typeof MRP_ADDITIONAL_KEYS>,
      InventoryItemMrpSelectSource,
      TClearable,
      InventoryItemMrpSelectSort
    >
      name="mrpIds"
      label="MRP"
      placeholder="Any"
      {...selectorFilterProps(MRP_DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/inventory-item-mrps"
      params={{ mode: InventoryItemMrpPickerModeValues.ITEM, inventoryItemId }}
    />
  );
}
InventoryItemMrpFilter.displayName = 'InventoryItemMrpFilter';
InventoryItemMrpFilter.defaultLabel = 'MRP';
InventoryItemMrpFilter.defaultName = 'mrpIds';
