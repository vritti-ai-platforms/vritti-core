import {
  type NoAdditionalKeys,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type {
  PartyBankAccountSelectFields,
  PartyBankAccountSelectSort,
  PartyBankAccountSelectSource,
} from '@/schemas/party-bank-accounts';

export type PartyBankAccountSelectorProps<
  TKeys extends string = never,
  TClearable extends boolean = false,
> = SelectorProps<
  PartyBankAccountSelectFields,
  TKeys,
  PartyBankAccountSelectSource,
  NoAdditionalKeys,
  TClearable,
  PartyBankAccountSelectSort
> & {
  partyId: string | undefined;
};

const DEFAULTS: SelectorDefaults<
  PartyBankAccountSelectFields,
  NoAdditionalKeys,
  PartyBankAccountSelectSource,
  PartyBankAccountSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'accountName', descriptionKey: 'maskedAccount' },
};

// A picker over a party's active bank accounts, each described by its bank and masked number; inert until the party is
// known
export function PartyBankAccountSelector<TKeys extends string = never, TClearable extends boolean = false>({
  partyId,
  fieldKeys,
  ...props
}: PartyBankAccountSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      PartyBankAccountSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      PartyBankAccountSelectSource,
      TClearable,
      PartyBankAccountSelectSort
    >
      label="Bank Account"
      placeholder={partyId ? 'Select a bank account' : 'Select a supplier first'}
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      disabled={!partyId || props.disabled}
      optionsEndpoint={partyId ? 'commerce-api/select-api/party-bank-accounts' : undefined}
      params={partyId ? { partyId } : undefined}
    />
  );
}
