import {
  type NoAdditionalKeys,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type {
  PackagingTypeSelectFields,
  PackagingTypeSelectSort,
  PackagingTypeSelectSource,
} from '@/schemas/packaging-types';

export type PackagingTypeSelectorProps<
  TKeys extends string = never,
  TClearable extends boolean = false,
> = SelectorProps<
  PackagingTypeSelectFields,
  TKeys,
  PackagingTypeSelectSource,
  NoAdditionalKeys,
  TClearable,
  PackagingTypeSelectSort
>;

const DEFAULTS: SelectorDefaults<
  PackagingTypeSelectFields,
  NoAdditionalKeys,
  PackagingTypeSelectSource,
  PackagingTypeSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code' },
};

// An active packaging type picker, each described by its code
export function PackagingTypeSelector<TKeys extends string = never, TClearable extends boolean = false>({
  fieldKeys,
  ...props
}: PackagingTypeSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      PackagingTypeSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      PackagingTypeSelectSource,
      TClearable,
      PackagingTypeSelectSort
    >
      label="Packaging Type"
      placeholder="Select packaging type"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/packaging-types"
    />
  );
}
