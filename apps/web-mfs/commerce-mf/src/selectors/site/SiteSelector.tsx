import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { SiteSelectSort, SiteSelectSource } from '@/schemas/sites';

export type SiteSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
  NoSelectFields,
  TKeys,
  SiteSelectSource,
  NoAdditionalKeys,
  TClearable,
  SiteSelectSort
> & {
  notCarryingItemId?: string;
};

const DEFAULTS: SelectorDefaults<NoSelectFields, NoAdditionalKeys, SiteSelectSource, SiteSelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code' },
};

// A picker over the legal entity's active sites; `notCarryingItemId` keeps the sites an item can still be added to
export function SiteSelector<TKeys extends string = never, TClearable extends boolean = false>({
  notCarryingItemId,
  fieldKeys,
  ...props
}: SiteSelectorProps<TKeys, TClearable>) {
  return (
    <Select<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, SiteSelectSource, TClearable, SiteSelectSort>
      label="Site"
      placeholder="Select site"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="select-api/sites"
      params={notCarryingItemId ? { notCarrying: notCarryingItemId } : {}}
    />
  );
}
