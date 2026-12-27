import {
  type NoAdditionalKeys,
  type NoSelectFields,
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorKeys,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import type { ExchangeRateTypeSelectSort, ExchangeRateTypeSelectSource } from '@/schemas/exchange-rates';

export type ExchangeRateTypeFilterProps<
  TKeys extends string = never,
  TClearable extends boolean = true,
> = SelectorFilterProps<
  NoSelectFields,
  TKeys,
  ExchangeRateTypeSelectSource,
  NoAdditionalKeys,
  TClearable,
  ExchangeRateTypeSelectSort
>;

const DEFAULTS: SelectorDefaults<
  NoSelectFields,
  NoAdditionalKeys,
  ExchangeRateTypeSelectSource,
  ExchangeRateTypeSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code' },
};

// A filter by exchange rate type
export function ExchangeRateTypeFilter<TKeys extends string = never, TClearable extends boolean = true>({
  fieldKeys,
  ...props
}: ExchangeRateTypeFilterProps<TKeys, TClearable>) {
  return (
    <SelectFilter<
      NoSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      ExchangeRateTypeSelectSource,
      TClearable,
      ExchangeRateTypeSelectSort
    >
      name="rateTypeId"
      label="Rate Type"
      placeholder="Select rate type"
      {...selectorFilterProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/exchange-rate-types"
    />
  );
}
ExchangeRateTypeFilter.displayName = 'ExchangeRateTypeFilter';
ExchangeRateTypeFilter.defaultLabel = 'Rate Type';
ExchangeRateTypeFilter.defaultName = 'rateTypeId';
