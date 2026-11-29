import {
  type NoAdditionalKeys,
  type NoSelectFields,
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorKeys,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import type { SiteSelectSource } from '@/schemas/sites';

export type SiteFilterProps<TKeys extends string = never> = SelectorFilterProps<
  NoSelectFields,
  SiteSelectSource,
  TKeys
>;

const DEFAULTS: SelectorDefaults<NoSelectFields, SiteSelectSource, NoAdditionalKeys> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code' },
};

// A filter by the legal entity's sites with async search
export function SiteFilter<TKeys extends string = never>({ fieldKeys, ...props }: SiteFilterProps<TKeys>) {
  return (
    <SelectFilter<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, SiteSelectSource>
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
