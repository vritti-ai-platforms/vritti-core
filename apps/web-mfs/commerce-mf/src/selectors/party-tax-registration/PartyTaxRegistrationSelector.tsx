import {
  type NoAdditionalKeys,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type {
  PartyTaxRegistrationSelectFields,
  PartyTaxRegistrationSelectSort,
  PartyTaxRegistrationSelectSource,
} from '@/schemas/party-registrations';

export type PartyTaxRegistrationSelectorProps<
  TKeys extends string = never,
  TClearable extends boolean = false,
> = SelectorProps<
  PartyTaxRegistrationSelectFields,
  TKeys,
  PartyTaxRegistrationSelectSource,
  NoAdditionalKeys,
  TClearable,
  PartyTaxRegistrationSelectSort
> & {
  partyId: string | undefined;
  salesTaxOnly?: boolean;
};

const DEFAULTS: SelectorDefaults<
  PartyTaxRegistrationSelectFields,
  NoAdditionalKeys,
  PartyTaxRegistrationSelectSource,
  PartyTaxRegistrationSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'registrationNumber', descriptionKey: 'registrationType' },
};

// A picker over a party's active tax registrations, `salesTaxOnly` keeping the sales tax ones; inert until the party is
// known
export function PartyTaxRegistrationSelector<TKeys extends string = never, TClearable extends boolean = false>({
  partyId,
  salesTaxOnly,
  fieldKeys,
  ...props
}: PartyTaxRegistrationSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      PartyTaxRegistrationSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      PartyTaxRegistrationSelectSource,
      TClearable,
      PartyTaxRegistrationSelectSort
    >
      label="Tax Registration"
      placeholder={partyId ? 'Select a tax registration' : 'Select a supplier first'}
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      disabled={!partyId || props.disabled}
      optionsEndpoint={partyId ? 'commerce-api/select-api/party-tax-registrations' : undefined}
      params={partyId ? { partyId, ...(salesTaxOnly ? { salesTaxOnly: true } : {}) } : undefined}
    />
  );
}
