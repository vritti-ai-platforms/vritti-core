import {
  type NoAdditionalKeys,
  type NoSelectFields,
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorKeys,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import type { InventoryItemLotSelectSort, InventoryItemLotSelectSource } from '@/schemas/inventory-item-lots';

export type LotFilterProps<TKeys extends string = never, TClearable extends boolean = true> = SelectorFilterProps<
  NoSelectFields,
  TKeys,
  InventoryItemLotSelectSource,
  NoAdditionalKeys,
  TClearable,
  InventoryItemLotSelectSort
> & {
  inventoryItemId?: string;
};

const DEFAULTS: SelectorDefaults<
  NoSelectFields,
  NoAdditionalKeys,
  InventoryItemLotSelectSource,
  InventoryItemLotSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'lotNumber' },
};

// A filter by inventory item lot, one item's lots when `inventoryItemId` is given
export function LotFilter<TKeys extends string = never, TClearable extends boolean = true>({
  inventoryItemId,
  fieldKeys,
  ...props
}: LotFilterProps<TKeys, TClearable>) {
  return (
    <SelectFilter<
      NoSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      InventoryItemLotSelectSource,
      TClearable,
      InventoryItemLotSelectSort
    >
      name="lotId"
      label="Lot"
      placeholder="Select lot"
      {...selectorFilterProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/inventory-item-lots"
      params={inventoryItemId ? { inventoryItemId } : {}}
    />
  );
}
LotFilter.displayName = 'LotFilter';
LotFilter.defaultLabel = 'Lot';
LotFilter.defaultName = 'lotId';
