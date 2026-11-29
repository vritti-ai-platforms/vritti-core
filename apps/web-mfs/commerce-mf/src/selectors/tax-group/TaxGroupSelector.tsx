import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import { countryFlag, ISO_COUNTRIES } from '@vritti/quantum-ui/selects/iso-country';
import type { TaxGroupSelectSort, TaxGroupSelectSource } from '@/schemas/tax-groups';

type TaxGroupScope = { country: string | undefined; anyCountry?: never } | { anyCountry: true; country?: never };

export type TaxGroupSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
  NoSelectFields,
  TKeys,
  TaxGroupSelectSource,
  NoAdditionalKeys,
  TClearable,
  TaxGroupSelectSort
> &
  TaxGroupScope;

const COUNTRY_GROUPS = ISO_COUNTRIES.map((country) => ({
  id: country.code,
  name: `${countryFlag(country.code)} ${country.name}`,
}));

const DEFAULTS: SelectorDefaults<NoSelectFields, NoAdditionalKeys, TaxGroupSelectSource, TaxGroupSelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code' },
};

const ANY_COUNTRY_DEFAULTS: SelectorDefaults<
  NoSelectFields,
  NoAdditionalKeys,
  TaxGroupSelectSource,
  TaxGroupSelectSort
> = {
  fieldKeys: { ...DEFAULTS.fieldKeys, groupIdKey: 'countryCode' },
};

// A picker over one country's tax groups, inert until it is known; `anyCountry` lists all, for navigation
export function TaxGroupSelector<TKeys extends string = never, TClearable extends boolean = false>({
  country,
  anyCountry,
  fieldKeys,
  ...props
}: TaxGroupSelectorProps<TKeys, TClearable>) {
  const listed = anyCountry || !!country;
  return (
    <Select<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, TaxGroupSelectSource, TClearable, TaxGroupSelectSort>
      label="Tax Group"
      placeholder={listed ? 'Select tax group' : 'Select a country first'}
      searchable
      groups={anyCountry ? COUNTRY_GROUPS : undefined}
      {...selectorProps(anyCountry ? ANY_COUNTRY_DEFAULTS : DEFAULTS, fieldKeys)}
      {...props}
      disabled={!listed || props.disabled}
      optionsEndpoint={listed ? 'commerce-api/select-api/tax-groups' : undefined}
      params={country ? { country } : undefined}
    />
  );
}
