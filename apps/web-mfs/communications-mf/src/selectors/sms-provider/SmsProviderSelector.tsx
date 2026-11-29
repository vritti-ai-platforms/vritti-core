import {
  type NoAdditionalKeys,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { SmsProviderSelectFields, SmsProviderSelectSource } from '@/schemas/sms-providers';

export type SmsProviderSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
  SmsProviderSelectFields,
  SmsProviderSelectSource,
  TKeys,
  NoAdditionalKeys,
  TClearable
>;

const DEFAULTS: SelectorDefaults<SmsProviderSelectFields, SmsProviderSelectSource, NoAdditionalKeys> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name' },
};

// An SMS provider picker with async search — the org's own providers plus Vritti's senders
export function SmsProviderSelector<TKeys extends string = never, TClearable extends boolean = false>({
  fieldKeys,
  ...props
}: SmsProviderSelectorProps<TKeys, TClearable>) {
  return (
    <Select<SmsProviderSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, SmsProviderSelectSource, TClearable>
      label="SMS Provider"
      placeholder="Select provider"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="communications-api/select-api/sms-providers"
    />
  );
}
