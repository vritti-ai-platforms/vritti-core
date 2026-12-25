import {
  Select,
  type SelectedOption,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { PriceElementSelectFields, PriceElementSelectSort, PriceElementSelectSource } from '@/schemas/pricing';

const ADDITIONAL_KEYS = 'kind,source,calculation' as const;

export type PriceElementOption = SelectedOption<PriceElementSelectFields, typeof ADDITIONAL_KEYS>;

export type PriceElementSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
  PriceElementSelectFields,
  TKeys,
  PriceElementSelectSource,
  typeof ADDITIONAL_KEYS,
  TClearable,
  PriceElementSelectSort
>;

const DEFAULTS: SelectorDefaults<
  PriceElementSelectFields,
  typeof ADDITIONAL_KEYS,
  PriceElementSelectSource,
  PriceElementSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code', additionalKeys: ADDITIONAL_KEYS },
};

// An active price element picker whose options carry the element's kind, source and calculation
export function PriceElementSelector<TKeys extends string = never, TClearable extends boolean = false>({
  fieldKeys,
  ...props
}: PriceElementSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      PriceElementSelectFields,
      SelectorKeys<TKeys, typeof ADDITIONAL_KEYS>,
      PriceElementSelectSource,
      TClearable,
      PriceElementSelectSort
    >
      label="Price Element"
      placeholder="Select price element"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/price-elements"
    />
  );
}
