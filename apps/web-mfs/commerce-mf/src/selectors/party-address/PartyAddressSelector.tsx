import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { PartyAddressSelectSource } from '@/schemas/party-addresses';

export type PartyAddressSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
  NoSelectFields,
  TKeys,
  PartyAddressSelectSource,
  NoAdditionalKeys,
  TClearable
> & {
  partyId: string | undefined;
};

const DEFAULTS: SelectorDefaults<NoSelectFields, NoAdditionalKeys, PartyAddressSelectSource> = {
  fieldKeys: { valueKey: 'id', labelKey: 'address' },
};

// A picker over a party's addresses, each shown as one line; inert until the party is known
export function PartyAddressSelector<TKeys extends string = never, TClearable extends boolean = false>({
  partyId,
  fieldKeys,
  ...props
}: PartyAddressSelectorProps<TKeys, TClearable>) {
  return (
    <Select<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, PartyAddressSelectSource, TClearable>
      label="Address"
      placeholder={partyId ? 'Select an address' : 'Select a supplier first'}
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      disabled={!partyId || props.disabled}
      optionsEndpoint={partyId ? 'commerce-api/select-api/party-addresses' : undefined}
      params={partyId ? { partyId } : undefined}
    />
  );
}
