import {
  type NoAdditionalKeys,
  type NoSelectFields,
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorKeys,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import type { SiteSelectSort, SiteSelectSource } from '@/schemas/sites';

export type SiteFilterProps<TKeys extends string = never, TClearable extends boolean = true> = SelectorFilterProps<
  NoSelectFields,
  TKeys,
  SiteSelectSource,
  NoAdditionalKeys,
  TClearable,
  SiteSelectSort
>;

const DEFAULTS: SelectorDefaults<NoSelectFields, NoAdditionalKeys, SiteSelectSource, SiteSelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code' },
};

// A filter by the legal entity's sites with async search
export function SiteFilter<TKeys extends string = never, TClearable extends boolean = true>({
  fieldKeys,
  ...props
}: SiteFilterProps<TKeys, TClearable>) {
  return (
    <SelectFilter<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, SiteSelectSource, TClearable, SiteSelectSort>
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
