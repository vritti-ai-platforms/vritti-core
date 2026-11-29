import {
  type NoAdditionalKeys,
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorKeys,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import type { TaxJurisdictionSelectFields, TaxJurisdictionSelectSource } from '@/schemas/tax-jurisdictions';

export type JurisdictionFilterProps<TKeys extends string = never> = SelectorFilterProps<
  TaxJurisdictionSelectFields,
  TaxJurisdictionSelectSource,
  TKeys
> & {
  country: string;
};

const DEFAULTS: SelectorDefaults<TaxJurisdictionSelectFields, TaxJurisdictionSelectSource, NoAdditionalKeys> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code' },
};

// A filter over one country's tax jurisdictions with async search
export function JurisdictionFilter<TKeys extends string = never>({
  country,
  fieldKeys,
  ...props
}: JurisdictionFilterProps<TKeys>) {
  return (
    <SelectFilter<TaxJurisdictionSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, TaxJurisdictionSelectSource>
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
