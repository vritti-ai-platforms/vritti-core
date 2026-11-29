import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type {
  CommunicationChannel,
  PartyCommunicationSelectSort,
  PartyCommunicationSelectSource,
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
  partyId: string | undefined;
  channel: CommunicationChannel;
};

const CHANNEL_DEFAULTS: Record<CommunicationChannel, { label: string; placeholder: string }> = {
  EMAIL: { label: 'Order Email', placeholder: 'Select an order email' },
  PHONE: { label: 'Order Phone', placeholder: 'Select an order phone' },
};

const DEFAULTS: SelectorDefaults<
  NoSelectFields,
  NoAdditionalKeys,
  PartyCommunicationSelectSource,
  PartyCommunicationSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'value' },
};

// A picker over a party's communications tagged Ordering on one channel; inert until the party is known
export function PartyCommunicationSelector<TKeys extends string = never, TClearable extends boolean = false>({
  partyId,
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
      description="From the supplier's communications tagged Ordering"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      disabled={!partyId || props.disabled}
      optionsEndpoint={partyId ? 'commerce-api/select-api/party-communications' : undefined}
      params={partyId ? { partyId, channel, function: 'ORDERING' } : undefined}
    />
  );
}
