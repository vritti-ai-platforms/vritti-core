import {
  type NoAdditionalKeys,
  type NoSelectFields,
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorKeys,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import type { StorageTypeSelectSource } from '@/schemas/storage-types';

export type StorageTypeFilterProps<TKeys extends string = never> = SelectorFilterProps<
  NoSelectFields,
  StorageTypeSelectSource,
  TKeys
>;

const DEFAULTS: SelectorDefaults<NoSelectFields, StorageTypeSelectSource, NoAdditionalKeys> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code' },
};

// A filter by storage type with async search
export function StorageTypeFilter<TKeys extends string = never>({
  fieldKeys,
  ...props
}: StorageTypeFilterProps<TKeys>) {
  return (
    <SelectFilter<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, StorageTypeSelectSource>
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
