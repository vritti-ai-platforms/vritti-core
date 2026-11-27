import { Select, type SelectedOption, type SelectProps } from '@vritti/quantum-ui/Select';
import type { DistributiveOmit } from '@vritti/quantum-ui/types/utility';
import { forwardRef } from 'react';
import { LEVEL_LABELS, type TaxJurisdictionSelectFields } from '@/schemas/tax-jurisdictions';

const ADDITIONAL_KEYS = 'level' as const;

// A jurisdiction picker's option: the jurisdiction's level
export type JurisdictionOption = SelectedOption<TaxJurisdictionSelectFields, typeof ADDITIONAL_KEYS>;

export type JurisdictionSelectorProps = DistributiveOmit<
  SelectProps<TaxJurisdictionSelectFields, typeof ADDITIONAL_KEYS>,
  'optionsEndpoint' | 'fieldKeys' | 'options'
> & {
  country: string | undefined;
};

const FIELD_KEYS = {
  valueKey: 'id',
  labelKey: 'name',
  descriptionKey: 'code',
  additionalKeys: ADDITIONAL_KEYS,
} as const;

// The jurisdiction's code, then its level
function describeJurisdiction(code: string, option: JurisdictionOption): string {
  return [code, LEVEL_LABELS[option.additionals.level]].filter(Boolean).join(' · ');
}

// Pre-configured Select over one country's tax jurisdictions; inert until the country is known
export const JurisdictionSelector = forwardRef<HTMLButtonElement, JurisdictionSelectorProps>(
  ({ country, params, ...props }, ref) => (
    <Select<TaxJurisdictionSelectFields, typeof ADDITIONAL_KEYS>
      ref={ref}
      label="Jurisdiction"
      placeholder={country ? 'Select jurisdiction' : 'Select a country first'}
      searchable
      fieldKeys={FIELD_KEYS}
      transformDescription={describeJurisdiction}
      {...props}
      disabled={!country || props.disabled}
      optionsEndpoint={country ? 'commerce-api/select-api/tax-jurisdictions' : undefined}
      params={country ? { ...params, country } : undefined}
    />
  ),
);
JurisdictionSelector.displayName = 'JurisdictionSelector';
