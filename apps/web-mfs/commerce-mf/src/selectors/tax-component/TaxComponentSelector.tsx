import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { TaxComponentSelectSort, TaxComponentSelectSource } from '@/schemas/tax-components';

export type TaxComponentSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
  NoSelectFields,
  TKeys,
  TaxComponentSelectSource,
  NoAdditionalKeys,
  TClearable,
  TaxComponentSelectSort
> & {
  country: string | undefined;
};

const DEFAULTS: SelectorDefaults<NoSelectFields, NoAdditionalKeys, TaxComponentSelectSource, TaxComponentSelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code' },
};

// A picker over one country's tax components, each described by its code; inert until the country is known
export function TaxComponentSelector<TKeys extends string = never, TClearable extends boolean = false>({
  country,
  fieldKeys,
  ...props
}: TaxComponentSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      NoSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      TaxComponentSelectSource,
      TClearable,
      TaxComponentSelectSort
    >
      label="Tax Component"
      placeholder={country ? 'Select tax component' : 'Select a country first'}
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      disabled={!country || props.disabled}
      optionsEndpoint={country ? 'commerce-api/select-api/tax-components' : undefined}
      params={country ? { country } : undefined}
    />
  );
}
