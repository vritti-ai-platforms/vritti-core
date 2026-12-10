import type { NoAdditionalKeys, SelectorKeys } from '@vritti/quantum-ui/Select';
import {
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import {
  type ItemUnitSelectSort,
  type UomKind,
  UomPickerModeValues,
  type UomSelectFields,
  type UomSelectSort,
  type UomSelectSource,
} from '@/schemas/uom';

type UomFilterSort = Extract<UomSelectSort, ItemUnitSelectSort>;

export type UomFilterProps<TKeys extends string = never, TClearable extends boolean = true> = SelectorFilterProps<
  UomSelectFields,
  TKeys,
  UomSelectSource,
  NoAdditionalKeys,
  TClearable,
  UomFilterSort
> &
  (
    | { inventoryItemId: string; dimensionId?: never; kind?: never }
    | { inventoryItemId?: never; dimensionId?: string; kind?: UomKind }
  );

const DEFAULTS: SelectorDefaults<UomSelectFields, NoAdditionalKeys, UomSelectSource, UomFilterSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name' },
};

// Filters by unit of measure: one item's units when given the item, else units of a dimension or kind
export function UomFilter<TKeys extends string = never, TClearable extends boolean = true>({
  inventoryItemId,
  dimensionId,
  kind,
  fieldKeys,
  ...props
}: UomFilterProps<TKeys, TClearable>) {
  return (
    <SelectFilter<UomSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, UomSelectSource, TClearable, UomFilterSort>
      name="uomId"
      label="Unit of Measure"
      placeholder="Select unit"
      {...selectorFilterProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/uom"
      params={
        inventoryItemId
          ? { mode: UomPickerModeValues.ITEM_UNITS, inventoryItemId }
          : {
              mode: UomPickerModeValues.UNITS,
              ...(dimensionId ? { dimensionId } : {}),
              ...(kind ? { kind } : {}),
            }
      }
    />
  );
}
UomFilter.displayName = 'UomFilter';
UomFilter.defaultLabel = 'Unit of Measure';
UomFilter.defaultName = 'uomId';
