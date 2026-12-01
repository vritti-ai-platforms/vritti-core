import {
  type NoAdditionalKeys,
  type NoSelectFields,
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorKeys,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import type { PurchasingGroupSelectSort, PurchasingGroupSelectSource } from '@/schemas/purchasing-groups';

export type PurchasingGroupFilterProps<
  TKeys extends string = never,
  TClearable extends boolean = true,
> = SelectorFilterProps<
  NoSelectFields,
  TKeys,
  PurchasingGroupSelectSource,
  NoAdditionalKeys,
  TClearable,
  PurchasingGroupSelectSort
>;

const DEFAULTS: SelectorDefaults<
  NoSelectFields,
  NoAdditionalKeys,
  PurchasingGroupSelectSource,
  PurchasingGroupSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code' },
};

// A filter by purchasing group; inactive groups stay listed so rows still carrying one can be found
export function PurchasingGroupFilter<TKeys extends string = never, TClearable extends boolean = true>({
  fieldKeys,
  ...props
}: PurchasingGroupFilterProps<TKeys, TClearable>) {
  return (
    <SelectFilter<
      NoSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      PurchasingGroupSelectSource,
      TClearable,
      PurchasingGroupSelectSort
    >
      name="purchasingGroupId"
      label="Purchasing Group"
      placeholder="Select purchasing group"
      {...selectorFilterProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/purchasing-groups"
      params={{ includeInactive: true }}
    />
  );
}
PurchasingGroupFilter.displayName = 'PurchasingGroupFilter';
PurchasingGroupFilter.defaultLabel = 'Purchasing Group';
PurchasingGroupFilter.defaultName = 'purchasingGroupId';
