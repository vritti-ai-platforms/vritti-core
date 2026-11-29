import {
  Select,
  type SelectedOption,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import {
  LEVEL_LABELS,
  type TaxJurisdictionSelectFields,
  type TaxJurisdictionSelectSort,
  type TaxJurisdictionSelectSource,
} from '@/schemas/tax-jurisdictions';

const ADDITIONAL_KEYS = 'level' as const;

export type JurisdictionOption = SelectedOption<TaxJurisdictionSelectFields, typeof ADDITIONAL_KEYS>;

export type JurisdictionSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
  TaxJurisdictionSelectFields,
  TKeys,
  TaxJurisdictionSelectSource,
  typeof ADDITIONAL_KEYS,
  TClearable,
  TaxJurisdictionSelectSort
> & {
  country: string | undefined;
  excludeIds?: string[];
};

// The jurisdiction's code, then its level
function describeJurisdiction(code: string, option: JurisdictionOption): string {
  return [code, LEVEL_LABELS[option.additionals.level]].filter(Boolean).join(' · ');
}

const DEFAULTS: SelectorDefaults<
  TaxJurisdictionSelectFields,
  typeof ADDITIONAL_KEYS,
  TaxJurisdictionSelectSource,
  TaxJurisdictionSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code', additionalKeys: ADDITIONAL_KEYS },
  rendering: { transformDescription: describeJurisdiction },
};

// A picker over one country's tax jurisdictions; inert until the country is known
export function JurisdictionSelector<TKeys extends string = never, TClearable extends boolean = false>({
  country,
  excludeIds,
  fieldKeys,
  ...props
}: JurisdictionSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      TaxJurisdictionSelectFields,
      SelectorKeys<TKeys, typeof ADDITIONAL_KEYS>,
      TaxJurisdictionSelectSource,
      TClearable,
      TaxJurisdictionSelectSort
    >
      label="Jurisdiction"
      placeholder={country ? 'Select jurisdiction' : 'Select a country first'}
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      disabled={!country || props.disabled}
      optionsEndpoint={country ? 'commerce-api/select-api/tax-jurisdictions' : undefined}
      params={country ? { country, ...(excludeIds?.length ? { excludeIds: excludeIds.join(',') } : {}) } : undefined}
    />
  );
}
