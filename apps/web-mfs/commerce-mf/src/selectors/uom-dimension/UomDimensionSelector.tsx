import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import {
  UomDimensionPickerModeValues,
  type UomDimensionSelectSort,
  type UomDimensionSelectSource,
} from '@/schemas/properties';

export type UomDimensionSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
  NoSelectFields,
  TKeys,
  UomDimensionSelectSource,
  NoAdditionalKeys,
  TClearable,
  UomDimensionSelectSort
> & {
  mode?: (typeof UomDimensionPickerModeValues)[keyof typeof UomDimensionPickerModeValues];
};

const DEFAULTS: SelectorDefaults<NoSelectFields, NoAdditionalKeys, UomDimensionSelectSource, UomDimensionSelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name' },
};

// A unit group picker: every group, or with mode physical only those with a single base unit
export function UomDimensionSelector<TKeys extends string = never, TClearable extends boolean = false>({
  mode = UomDimensionPickerModeValues.ALL,
  fieldKeys,
  ...props
}: UomDimensionSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      NoSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      UomDimensionSelectSource,
      TClearable,
      UomDimensionSelectSort
    >
      label="Unit Group"
      placeholder="Select unit group"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/uom-dimensions"
      params={{ mode }}
    />
  );
}
