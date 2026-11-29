import {
  type NoAdditionalKeys,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { WhatsappAccountSelectFields, WhatsappAccountSelectSource } from '@/schemas/whatsapp-accounts';

export type WhatsappAccountSelectorProps<
  TKeys extends string = never,
  TClearable extends boolean = false,
> = SelectorProps<WhatsappAccountSelectFields, WhatsappAccountSelectSource, TKeys, NoAdditionalKeys, TClearable>;

const DEFAULTS: SelectorDefaults<WhatsappAccountSelectFields, WhatsappAccountSelectSource, NoAdditionalKeys> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name' },
};

// A WhatsApp account picker with async search
export function WhatsappAccountSelector<TKeys extends string = never, TClearable extends boolean = false>({
  fieldKeys,
  ...props
}: WhatsappAccountSelectorProps<TKeys, TClearable>) {
  return (
    <Select<WhatsappAccountSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, WhatsappAccountSelectSource, TClearable>
      label="WhatsApp Account"
      placeholder="Select account"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="communications-api/select-api/whatsapp-accounts"
    />
  );
}
