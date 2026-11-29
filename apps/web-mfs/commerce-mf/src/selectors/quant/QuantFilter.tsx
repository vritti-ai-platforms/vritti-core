import type { NoAdditionalKeys, SelectorKeys } from '@vritti/quantum-ui/Select';
import {
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import {
  QuantPickerModeValues,
  type QuantSelectFields,
  type QuantSelectSort,
  type QuantSelectSource,
} from '@/schemas/inventory-item-quants';

export type QuantFilterProps<TKeys extends string = never, TClearable extends boolean = true> = SelectorFilterProps<
  QuantSelectFields,
  TKeys,
  QuantSelectSource,
  NoAdditionalKeys,
  TClearable,
  QuantSelectSort
> & {
  inventoryItemId?: string;
};

const DEFAULTS: SelectorDefaults<QuantSelectFields, NoAdditionalKeys, QuantSelectSource, QuantSelectSort> = {
  fieldKeys: {},
};

// A filter by quant: one item's by lot and location when `inventoryItemId` is given, else every item's by item and lot
export function QuantFilter<TKeys extends string = never, TClearable extends boolean = true>({
  inventoryItemId,
  fieldKeys,
  ...props
}: QuantFilterProps<TKeys, TClearable>) {
  return (
    <SelectFilter<
      QuantSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      QuantSelectSource,
      TClearable,
      QuantSelectSort
    >
      name="quantId"
      label="Quant"
      placeholder="Select quant"
      {...selectorFilterProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/inventory-item-quants"
      params={
        inventoryItemId ? { mode: QuantPickerModeValues.ITEM, inventoryItemId } : { mode: QuantPickerModeValues.ALL }
      }
    />
  );
}
QuantFilter.displayName = 'QuantFilter';
QuantFilter.defaultLabel = 'Quant';
QuantFilter.defaultName = 'quantId';
