import {
  type NoAdditionalKeys,
  type NoSelectFields,
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorKeys,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import type { InventoryItemSerialSelectSort, InventoryItemSerialSelectSource } from '@/schemas/inventory-item-serials';

export type SerialFilterProps<TKeys extends string = never, TClearable extends boolean = true> = SelectorFilterProps<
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

// A filter by serial, one quant's serials when `quantId` is given
export function SerialFilter<TKeys extends string = never, TClearable extends boolean = true>({
  quantId,
  fieldKeys,
  ...props
}: SerialFilterProps<TKeys, TClearable>) {
  return (
    <SelectFilter<
      NoSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      InventoryItemSerialSelectSource,
      TClearable,
      InventoryItemSerialSelectSort
    >
      name="serialId"
      label="Serial"
      placeholder="Select serial"
      {...selectorFilterProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/inventory-item-serials"
      params={quantId ? { quantId } : {}}
    />
  );
}
SerialFilter.displayName = 'SerialFilter';
SerialFilter.defaultLabel = 'Serial';
SerialFilter.defaultName = 'serialId';
