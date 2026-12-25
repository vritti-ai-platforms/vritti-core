import {
  Select,
  type SelectedOption,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { PropertySelectFields, PropertySelectSort, PropertySelectSource } from '@/schemas/properties';

const ADDITIONAL_KEYS = 'code,type,uomDimensionId,decimalPlaces,isMultiValued' as const;

export type PropertyOption = SelectedOption<PropertySelectFields, typeof ADDITIONAL_KEYS>;

export type PropertySelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
  PropertySelectFields,
  TKeys,
  PropertySelectSource,
  typeof ADDITIONAL_KEYS,
  TClearable,
  PropertySelectSort
> & {
  excludeIds?: string[];
};

const DEFAULTS: SelectorDefaults<
  PropertySelectFields,
  typeof ADDITIONAL_KEYS,
  PropertySelectSource,
  PropertySelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code', additionalKeys: ADDITIONAL_KEYS },
};

// An active property picker, each described by its code; `excludeIds` leaves out the properties already chosen
export function PropertySelector<TKeys extends string = never, TClearable extends boolean = false>({
  excludeIds,
  fieldKeys,
  ...props
}: PropertySelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      PropertySelectFields,
      SelectorKeys<TKeys, typeof ADDITIONAL_KEYS>,
      PropertySelectSource,
      TClearable,
      PropertySelectSort
    >
      label="Property"
      placeholder="Select property"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/properties"
      params={excludeIds?.length ? { excludeIds: excludeIds.join(',') } : {}}
    />
  );
}
