import { type NoSelectFields, Select, type SelectProps } from '@vritti/quantum-ui/Select';
import { useMemo } from 'react';
import { registrationTypeOptions } from '@/schemas/party-registrations';

export type RegistrationTypeSelectorProps = Omit<
  SelectProps<NoSelectFields, never, string, false>,
  'options' | 'optionsEndpoint' | 'params' | 'fieldKeys'
> & {
  countryCode: string | undefined;
};

// A picker over a country's tax registration types (GSTIN, VAT number, ABN, …) and Other, the first picked when empty
export function RegistrationTypeSelector({ countryCode, ...props }: RegistrationTypeSelectorProps) {
  const options = useMemo(() => registrationTypeOptions(countryCode), [countryCode]);
  return (
    <Select<NoSelectFields, never, string, false>
      label="Registration Type"
      placeholder="Select type"
      searchable={options.length > 8}
      selectFirst
      {...props}
      clearable={false}
      options={options}
    />
  );
}
