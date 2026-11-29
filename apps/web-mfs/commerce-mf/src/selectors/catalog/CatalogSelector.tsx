import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { CatalogSelectSort, CatalogSelectSource } from '@/schemas/catalogs';

export type CatalogSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
  NoSelectFields,
  TKeys,
  CatalogSelectSource,
  NoAdditionalKeys,
  TClearable,
  CatalogSelectSort
> & {
  excludeIds?: string[];
};

const DEFAULTS: SelectorDefaults<NoSelectFields, NoAdditionalKeys, CatalogSelectSource, CatalogSelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name' },
};

// An active catalog picker; `excludeIds` leaves out the catalogs already chosen
export function CatalogSelector<TKeys extends string = never, TClearable extends boolean = false>({
  excludeIds,
  fieldKeys,
  ...props
}: CatalogSelectorProps<TKeys, TClearable>) {
  return (
    <Select<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, CatalogSelectSource, TClearable, CatalogSelectSort>
      label="Catalog"
      placeholder="Select catalog"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/catalogs"
      params={excludeIds?.length ? { excludeIds: excludeIds.join(',') } : {}}
    />
  );
}
