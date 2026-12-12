import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import {
  type CommunicationChannel,
  PartyCommunicationPickerModeValues,
  type PartyCommunicationSelectSort,
  type PartyCommunicationSelectSource,
} from '@/schemas/party-communications';

export type PartyCommunicationSelectorProps<
  TKeys extends string = never,
  TClearable extends boolean = false,
> = SelectorProps<
  NoSelectFields,
  TKeys,
  PartyCommunicationSelectSource,
  NoAdditionalKeys,
  TClearable,
  PartyCommunicationSelectSort
> & {
  mode: typeof PartyCommunicationPickerModeValues.ORDERING;
  // The supplier's company (or person) the values belong to
  partyId: string | undefined;
  // The person picked to take its orders, whose values are offered beside the party's
  personId?: string;
  channel: CommunicationChannel;
};

const CHANNEL_DEFAULTS: Record<CommunicationChannel, { label: string; placeholder: string }> = {
  EMAIL: { label: 'Order Email', placeholder: 'Select an email' },
  PHONE: { label: 'Order Phone', placeholder: 'Select a phone' },
};

const ORDERING_DEFAULTS: SelectorDefaults<
  NoSelectFields,
  NoAdditionalKeys,
  PartyCommunicationSelectSource,
  PartyCommunicationSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'value', groupIdKey: 'partyId' },
};

// A picker over a supplier party's emails or phones on one channel, with those of the person taking its orders, grouped
// by whom they belong to; inert until the party is known
export function PartyCommunicationSelector<TKeys extends string = never, TClearable extends boolean = false>({
  mode,
  partyId,
  personId,
  channel,
  fieldKeys,
  ...props
}: PartyCommunicationSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      NoSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      PartyCommunicationSelectSource,
      TClearable,
      PartyCommunicationSelectSort
    >
      label={CHANNEL_DEFAULTS[channel].label}
      placeholder={partyId ? CHANNEL_DEFAULTS[channel].placeholder : 'Select a supplier first'}
      searchable
      {...selectorProps(ORDERING_DEFAULTS, fieldKeys)}
      {...props}
      disabled={!partyId || props.disabled}
      optionsEndpoint={partyId ? 'commerce-api/select-api/party-communications' : undefined}
      params={partyId ? { mode, partyId, channel, ...(personId ? { personId } : {}) } : undefined}
    />
  );
}
