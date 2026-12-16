import type { NumberHolder } from '@vritti/country-rules/identifiers';
import { type NoSelectFields, Select, type SelectProps } from '@vritti/quantum-ui/Select';
import { useMemo } from 'react';
import { identifierTypeOptions } from '@/schemas/party-identifiers';

export type IdentifierTypeSelectorProps<TClearable extends boolean = false> = Omit<
  SelectProps<NoSelectFields, never, string, TClearable>,
  'options' | 'optionsEndpoint' | 'params' | 'fieldKeys'
> & {
  countryCode: string;
  holder: NumberHolder;
};

// A picker over the identifier types of a person or a company in a country (PAN, EIN, LEI, …) and the general types
export function IdentifierTypeSelector<TClearable extends boolean = false>({
  countryCode,
  holder,
  ...props
}: IdentifierTypeSelectorProps<TClearable>) {
  const options = useMemo(() => identifierTypeOptions(countryCode, holder), [countryCode, holder]);
  return (
    <Select<NoSelectFields, never, string, TClearable>
      label="Type"
      placeholder="Select type"
      searchable={options.length > 8}
      {...props}
      options={options}
    />
  );
}
