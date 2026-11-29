import type { NoAdditionalKeys, SelectorKeys } from '@vritti/quantum-ui/Select';
import {
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import { UomPickerModeValues, type UomSelectFields, type UomSelectSort, type UomSelectSource } from '@/schemas/uom';

export type UomFilterProps<TKeys extends string = never, TClearable extends boolean = true> = SelectorFilterProps<
  UomSelectFields,
  TKeys,
  UomSelectSource,
  NoAdditionalKeys,
  TClearable,
  UomSelectSort
> & {
  inventoryItemId?: string;
  baseOnly?: boolean;
};

const DEFAULTS: SelectorDefaults<UomSelectFields, NoAdditionalKeys, UomSelectSource, UomSelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name' },
};

// A filter by unit of measure; `inventoryItemId` keeps the units one item transacts in, `baseOnly` the base units
export function UomFilter<TKeys extends string = never, TClearable extends boolean = true>({
  inventoryItemId,
  baseOnly,
  fieldKeys,
  ...props
}: UomFilterProps<TKeys, TClearable>) {
  return (
    <SelectFilter<UomSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, UomSelectSource, TClearable, UomSelectSort>
      name="uomId"
      label="Unit of Measure"
      placeholder="Select unit"
      {...selectorFilterProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/uom"
      params={{
        mode: UomPickerModeValues.UNITS,
        ...(inventoryItemId ? { inventoryItemId } : {}),
        ...(baseOnly ? { baseOnly: true } : {}),
      }}
    />
  );
}
UomFilter.displayName = 'UomFilter';
UomFilter.defaultLabel = 'Unit of Measure';
UomFilter.defaultName = 'uomId';
