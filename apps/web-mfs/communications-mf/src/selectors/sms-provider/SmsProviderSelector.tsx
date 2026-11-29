import {
  type NoAdditionalKeys,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { SmsProviderSelectFields, SmsProviderSelectSort, SmsProviderSelectSource } from '@/schemas/sms-providers';

export type SmsProviderSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
  SmsProviderSelectFields,
  TKeys,
  SmsProviderSelectSource,
  NoAdditionalKeys,
  TClearable,
  SmsProviderSelectSort
>;

const DEFAULTS: SelectorDefaults<
  SmsProviderSelectFields,
  NoAdditionalKeys,
  SmsProviderSelectSource,
  SmsProviderSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name' },
};

// An SMS provider picker with async search — the org's own providers plus Vritti's senders
export function SmsProviderSelector<TKeys extends string = never, TClearable extends boolean = false>({
  fieldKeys,
  ...props
}: SmsProviderSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      SmsProviderSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      SmsProviderSelectSource,
      TClearable,
      SmsProviderSelectSort
    >
      label="SMS Provider"
      placeholder="Select provider"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="communications-api/select-api/sms-providers"
    />
  );
}
