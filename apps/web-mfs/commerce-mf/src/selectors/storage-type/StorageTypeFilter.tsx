import {
  type NoAdditionalKeys,
  type NoSelectFields,
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorKeys,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import type { StorageTypeSelectSort, StorageTypeSelectSource } from '@/schemas/storage-types';

export type StorageTypeFilterProps<
  TKeys extends string = never,
  TClearable extends boolean = true,
> = SelectorFilterProps<
  NoSelectFields,
  TKeys,
  StorageTypeSelectSource,
  NoAdditionalKeys,
  TClearable,
  StorageTypeSelectSort
>;

const DEFAULTS: SelectorDefaults<NoSelectFields, NoAdditionalKeys, StorageTypeSelectSource, StorageTypeSelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code' },
};

// A filter by storage type with async search
export function StorageTypeFilter<TKeys extends string = never, TClearable extends boolean = true>({
  fieldKeys,
  ...props
}: StorageTypeFilterProps<TKeys, TClearable>) {
  return (
    <SelectFilter<
      NoSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      StorageTypeSelectSource,
      TClearable,
      StorageTypeSelectSort
    >
      name="storageTypeId"
      label="Storage Type"
      placeholder="Select storage type"
      {...selectorFilterProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/storage-types"
    />
  );
}
StorageTypeFilter.displayName = 'StorageTypeFilter';
StorageTypeFilter.defaultLabel = 'Storage Type';
StorageTypeFilter.defaultName = 'storageTypeId';
