import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { InventoryItemLotSelectSort, InventoryItemLotSelectSource } from '@/schemas/inventory-item-lots';

export type LotSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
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

// An inventory item lot picker, one item's lots when `inventoryItemId` is given
export function LotSelector<TKeys extends string = never, TClearable extends boolean = false>({
  inventoryItemId,
  fieldKeys,
  ...props
}: LotSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      NoSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      InventoryItemLotSelectSource,
      TClearable,
      InventoryItemLotSelectSort
    >
      label="Lot"
      placeholder="Select or type a lot number"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/inventory-item-lots"
      params={inventoryItemId ? { inventoryItemId } : {}}
    />
  );
}
