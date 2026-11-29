import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { InventoryItemSerialSelectSort, InventoryItemSerialSelectSource } from '@/schemas/inventory-item-serials';

export type SerialSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
  NoSelectFields,
  TKeys,
  InventoryItemSerialSelectSource,
  NoAdditionalKeys,
  TClearable,
  InventoryItemSerialSelectSort
> & {
  quantId?: string;
};

const DEFAULTS: SelectorDefaults<
  NoSelectFields,
  NoAdditionalKeys,
  InventoryItemSerialSelectSource,
  InventoryItemSerialSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'serialNumber' },
};

// A picker over the available physical serials, one quant's when `quantId` is given
export function SerialSelector<TKeys extends string = never, TClearable extends boolean = false>({
  quantId,
  fieldKeys,
  ...props
}: SerialSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      NoSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      InventoryItemSerialSelectSource,
      TClearable,
      InventoryItemSerialSelectSort
    >
      label="Serial"
      placeholder="Select serial number"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/inventory-item-serials"
      params={quantId ? { quantId } : {}}
    />
  );
}
