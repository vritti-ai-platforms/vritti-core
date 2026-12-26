import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { PriceExclusionGroupSelectSort, PriceExclusionGroupSelectSource } from '@/schemas/pricing';

export type PriceExclusionGroupSelectorProps<
  TKeys extends string = never,
  TClearable extends boolean = false,
> = SelectorProps<
  NoSelectFields,
  TKeys,
  PriceExclusionGroupSelectSource,
  NoAdditionalKeys,
  TClearable,
  PriceExclusionGroupSelectSort
>;

const DEFAULTS: SelectorDefaults<
  NoSelectFields,
  NoAdditionalKeys,
  PriceExclusionGroupSelectSource,
  PriceExclusionGroupSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code' },
};

// An exclusion group picker, each described by its code
export function PriceExclusionGroupSelector<TKeys extends string = never, TClearable extends boolean = false>({
  fieldKeys,
  ...props
}: PriceExclusionGroupSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      NoSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      PriceExclusionGroupSelectSource,
      TClearable,
      PriceExclusionGroupSelectSort
    >
      label="Exclusion Group"
      placeholder="Select exclusion group"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/price-exclusion-groups"
    />
  );
}
