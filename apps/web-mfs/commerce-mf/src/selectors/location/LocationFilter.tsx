import {
  type NoAdditionalKeys,
  type NoSelectFields,
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorKeys,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import type { LocationSelectSource } from '@/schemas/locations';

export type LocationFilterProps<TKeys extends string = never> = SelectorFilterProps<
  NoSelectFields,
  LocationSelectSource,
  TKeys
>;

const DEFAULTS: SelectorDefaults<NoSelectFields, LocationSelectSource, NoAdditionalKeys> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name' },
};

// A filter by location with async search
export function LocationFilter<TKeys extends string = never>({ fieldKeys, ...props }: LocationFilterProps<TKeys>) {
  return (
    <SelectFilter<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, LocationSelectSource>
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
