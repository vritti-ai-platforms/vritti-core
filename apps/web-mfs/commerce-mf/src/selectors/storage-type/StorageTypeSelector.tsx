import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { StorageTypeSelectSort, StorageTypeSelectSource } from '@/schemas/storage-types';

export type StorageTypeSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
  NoSelectFields,
  TKeys,
  StorageTypeSelectSource,
  NoAdditionalKeys,
  TClearable,
  StorageTypeSelectSort
> & {
  excludeIds?: string[];
};

const DEFAULTS: SelectorDefaults<NoSelectFields, NoAdditionalKeys, StorageTypeSelectSource, StorageTypeSelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code' },
};

// A storage type picker, each described by its code; `excludeIds` leaves the types already chosen out
export function StorageTypeSelector<TKeys extends string = never, TClearable extends boolean = false>({
  excludeIds,
  fieldKeys,
  ...props
}: StorageTypeSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      NoSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      StorageTypeSelectSource,
      TClearable,
      StorageTypeSelectSort
    >
      label="Storage Type"
      placeholder="Select storage type"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/storage-types"
      params={excludeIds?.length ? { excludeIds: excludeIds.join(',') } : {}}
    />
  );
}
