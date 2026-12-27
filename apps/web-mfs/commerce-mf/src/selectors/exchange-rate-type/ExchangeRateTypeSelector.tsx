import {
  Select,
  type SelectedOption,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type {
  ExchangeRateTypeSelectFields,
  ExchangeRateTypeSelectSort,
  ExchangeRateTypeSelectSource,
} from '@/schemas/exchange-rates';

const ADDITIONAL_KEYS = 'twoWay,referenceCurrencyCode' as const;

export type ExchangeRateTypeOption = SelectedOption<ExchangeRateTypeSelectFields, typeof ADDITIONAL_KEYS>;

export type ExchangeRateTypeSelectorProps<
  TKeys extends string = never,
  TClearable extends boolean = false,
> = SelectorProps<
  ExchangeRateTypeSelectFields,
  TKeys,
  ExchangeRateTypeSelectSource,
  typeof ADDITIONAL_KEYS,
  TClearable,
  ExchangeRateTypeSelectSort
>;

const DEFAULTS: SelectorDefaults<
  ExchangeRateTypeSelectFields,
  typeof ADDITIONAL_KEYS,
  ExchangeRateTypeSelectSource,
  ExchangeRateTypeSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code', additionalKeys: ADDITIONAL_KEYS },
};

// Picks one of the organization's exchange rate types, each described by its code
export function ExchangeRateTypeSelector<TKeys extends string = never, TClearable extends boolean = false>({
  fieldKeys,
  ...props
}: ExchangeRateTypeSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      ExchangeRateTypeSelectFields,
      SelectorKeys<TKeys, typeof ADDITIONAL_KEYS>,
      ExchangeRateTypeSelectSource,
      TClearable,
      ExchangeRateTypeSelectSort
    >
      label="Rate Type"
      placeholder="Select rate type"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/exchange-rate-types"
    />
  );
}
