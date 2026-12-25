import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { PriceSearchSequenceSelectSort, PriceSearchSequenceSelectSource } from '@/schemas/pricing';

export type PriceSearchSequenceSelectorProps<
  TKeys extends string = never,
  TClearable extends boolean = false,
> = SelectorProps<
  NoSelectFields,
  TKeys,
  PriceSearchSequenceSelectSource,
  NoAdditionalKeys,
  TClearable,
  PriceSearchSequenceSelectSort
>;

const DEFAULTS: SelectorDefaults<
  NoSelectFields,
  NoAdditionalKeys,
  PriceSearchSequenceSelectSource,
  PriceSearchSequenceSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code' },
};

// A search sequence picker, each described by its code
export function PriceSearchSequenceSelector<TKeys extends string = never, TClearable extends boolean = false>({
  fieldKeys,
  ...props
}: PriceSearchSequenceSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      NoSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      PriceSearchSequenceSelectSource,
      TClearable,
      PriceSearchSequenceSelectSort
    >
      label="Search Sequence"
      placeholder="Select search sequence"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/price-search-sequences"
    />
  );
}
