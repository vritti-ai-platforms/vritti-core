import {
  type NoAdditionalKeys,
  type NoSelectFields,
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorKeys,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import type { LocationSelectSort, LocationSelectSource } from '@/schemas/locations';

export type LocationFilterProps<TKeys extends string = never, TClearable extends boolean = true> = SelectorFilterProps<
  NoSelectFields,
  TKeys,
  LocationSelectSource,
  NoAdditionalKeys,
  TClearable,
  LocationSelectSort
>;

const DEFAULTS: SelectorDefaults<NoSelectFields, NoAdditionalKeys, LocationSelectSource, LocationSelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name' },
};

// A filter by location with async search
export function LocationFilter<TKeys extends string = never, TClearable extends boolean = true>({
  fieldKeys,
  ...props
}: LocationFilterProps<TKeys, TClearable>) {
  return (
    <SelectFilter<
      NoSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      LocationSelectSource,
      TClearable,
      LocationSelectSort
    >
      name="locationId"
      label="Location"
      placeholder="Select location"
      {...selectorFilterProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/locations"
    />
  );
}
LocationFilter.displayName = 'LocationFilter';
LocationFilter.defaultLabel = 'Location';
LocationFilter.defaultName = 'locationId';
