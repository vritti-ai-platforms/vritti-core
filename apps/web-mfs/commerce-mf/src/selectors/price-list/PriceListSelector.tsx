import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { PriceListSelectSort, PriceListSelectSource } from '@/schemas/pricing';

export type PriceListSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
  NoSelectFields,
  TKeys,
  PriceListSelectSource,
  NoAdditionalKeys,
  TClearable,
  PriceListSelectSort
>;

const DEFAULTS: SelectorDefaults<NoSelectFields, NoAdditionalKeys, PriceListSelectSource, PriceListSelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code' },
};

// An active price list picker, each described by its code
export function PriceListSelector<TKeys extends string = never, TClearable extends boolean = false>({
  fieldKeys,
  ...props
}: PriceListSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      NoSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      PriceListSelectSource,
      TClearable,
      PriceListSelectSort
    >
      label="Price List"
      placeholder="Select price list"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/price-lists"
    />
  );
}
