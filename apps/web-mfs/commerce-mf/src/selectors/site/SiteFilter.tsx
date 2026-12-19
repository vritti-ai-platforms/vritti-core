import {
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorKeys,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import { type SiteSelectFields, type SiteSelectSort, type SiteSelectSource } from '@/schemas/sites';
import { SiteOptionRow } from './SiteOptionRow';

const ADDITIONAL_KEYS = 'type' as const;

export type SiteFilterProps<TKeys extends string = never, TClearable extends boolean = true> = SelectorFilterProps<
  SiteSelectFields,
  TKeys,
  SiteSelectSource,
  typeof ADDITIONAL_KEYS,
  TClearable,
  SiteSelectSort
>;

const DEFAULTS: SelectorDefaults<SiteSelectFields, typeof ADDITIONAL_KEYS, SiteSelectSource, SiteSelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code', additionalKeys: ADDITIONAL_KEYS },
  rendering: { renderOption: (row) => <SiteOptionRow {...row} /> },
};

// A filter by the workspace's sites with async search, each with its code and type
export function SiteFilter<TKeys extends string = never, TClearable extends boolean = true>({
  fieldKeys,
  ...props
}: SiteFilterProps<TKeys, TClearable>) {
  return (
    <SelectFilter<
      SiteSelectFields,
      SelectorKeys<TKeys, typeof ADDITIONAL_KEYS>,
      SiteSelectSource,
      TClearable,
      SiteSelectSort
    >
      name="siteId"
      label="Site"
      placeholder="Select site"
      {...selectorFilterProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="select-api/sites"
    />
  );
}
SiteFilter.displayName = 'SiteFilter';
SiteFilter.defaultLabel = 'Site';
SiteFilter.defaultName = 'siteId';
