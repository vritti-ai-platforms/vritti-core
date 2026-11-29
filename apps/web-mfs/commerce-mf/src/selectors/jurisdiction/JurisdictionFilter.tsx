import {
  type NoAdditionalKeys,
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorKeys,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import type {
  TaxJurisdictionSelectFields,
  TaxJurisdictionSelectSort,
  TaxJurisdictionSelectSource,
} from '@/schemas/tax-jurisdictions';

export type JurisdictionFilterProps<
  TKeys extends string = never,
  TClearable extends boolean = true,
> = SelectorFilterProps<
  TaxJurisdictionSelectFields,
  TKeys,
  TaxJurisdictionSelectSource,
  NoAdditionalKeys,
  TClearable,
  TaxJurisdictionSelectSort
> & {
  country: string;
};

const DEFAULTS: SelectorDefaults<
  TaxJurisdictionSelectFields,
  NoAdditionalKeys,
  TaxJurisdictionSelectSource,
  TaxJurisdictionSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code' },
};

// A filter over one country's tax jurisdictions with async search
export function JurisdictionFilter<TKeys extends string = never, TClearable extends boolean = true>({
  country,
  fieldKeys,
  ...props
}: JurisdictionFilterProps<TKeys, TClearable>) {
  return (
    <SelectFilter<
      TaxJurisdictionSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      TaxJurisdictionSelectSource,
      TClearable,
      TaxJurisdictionSelectSort
    >
      name="jurisdiction"
      label="State"
      placeholder="Select state"
      {...selectorFilterProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/tax-jurisdictions"
      params={{ country }}
    />
  );
}
JurisdictionFilter.displayName = 'JurisdictionFilter';
JurisdictionFilter.defaultLabel = 'State';
JurisdictionFilter.defaultName = 'jurisdiction';
