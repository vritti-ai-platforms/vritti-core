import {
  type NoAdditionalKeys,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import {
  CONTACT_FUNCTION_LABELS,
  type ContactFunction,
  type PartyContactSelectFields,
  type PartyContactSelectSort,
  type PartyContactSelectSource,
} from '@/schemas/companies';

export type PartyContactSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
  PartyContactSelectFields,
  TKeys,
  PartyContactSelectSource,
  NoAdditionalKeys,
  TClearable,
  PartyContactSelectSort
> & {
  partyId: string | undefined;
  contactFunction?: ContactFunction;
};

const DEFAULTS: SelectorDefaults<
  PartyContactSelectFields,
  NoAdditionalKeys,
  PartyContactSelectSource,
  PartyContactSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'displayName', descriptionKey: 'jobTitle' },
};

// A picker over a company's active contacts, or only those holding a function with the primary holder first; inert
// until the company is known
export function PartyContactSelector<TKeys extends string = never, TClearable extends boolean = false>({
  partyId,
  contactFunction,
  fieldKeys,
  ...props
}: PartyContactSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      PartyContactSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      PartyContactSelectSource,
      TClearable,
      PartyContactSelectSort
    >
      label={contactFunction ? `${CONTACT_FUNCTION_LABELS[contactFunction]} Contact` : 'Contact'}
      placeholder={partyId ? 'Select a contact' : 'Select a supplier first'}
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      disabled={!partyId || props.disabled}
      optionsEndpoint={partyId ? 'commerce-api/select-api/party-contacts' : undefined}
      params={partyId ? { partyId, ...(contactFunction ? { function: contactFunction } : {}) } : undefined}
    />
  );
}
