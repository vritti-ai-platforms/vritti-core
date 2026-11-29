import {
  type NoAdditionalKeys,
  type NoSelectFields,
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorKeys,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import type { InventoryItemSerialSelectSource } from '@/schemas/inventory-item-serials';

export type SerialFilterProps<TKeys extends string = never> = SelectorFilterProps<
  NoSelectFields,
  InventoryItemSerialSelectSource,
  TKeys
> & {
  quantId?: string;
};

const DEFAULTS: SelectorDefaults<NoSelectFields, InventoryItemSerialSelectSource, NoAdditionalKeys> = {
  fieldKeys: { valueKey: 'id', labelKey: 'serialNumber' },
};

// A filter by serial, one quant's serials when `quantId` is given
export function SerialFilter<TKeys extends string = never>({ quantId, fieldKeys, ...props }: SerialFilterProps<TKeys>) {
  return (
    <SelectFilter<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, InventoryItemSerialSelectSource>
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
