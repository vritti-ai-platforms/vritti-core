import {
  type NoAdditionalKeys,
  type NoSelectFields,
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorKeys,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import type { ImportChargeSelectSort, ImportChargeSelectSource } from '@/schemas/import-rules';

export type ImportChargeFilterProps<
  TKeys extends string = never,
  TClearable extends boolean = true,
> = SelectorFilterProps<
  NoSelectFields,
  TKeys,
  ImportChargeSelectSource,
  NoAdditionalKeys,
  TClearable,
  ImportChargeSelectSort
>;

const DEFAULTS: SelectorDefaults<NoSelectFields, NoAdditionalKeys, ImportChargeSelectSource, ImportChargeSelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'countryCode' },
};

// A filter by import charge
export function ImportChargeFilter<TKeys extends string = never, TClearable extends boolean = true>({
  fieldKeys,
  ...props
}: ImportChargeFilterProps<TKeys, TClearable>) {
  return (
    <SelectFilter<
      NoSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      ImportChargeSelectSource,
      TClearable,
      ImportChargeSelectSort
    >
      name="chargeId"
      label="Import Charge"
      placeholder="Select import charge"
      {...selectorFilterProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/import-charges"
    />
  );
}
ImportChargeFilter.displayName = 'ImportChargeFilter';
ImportChargeFilter.defaultLabel = 'Import Charge';
ImportChargeFilter.defaultName = 'chargeId';
