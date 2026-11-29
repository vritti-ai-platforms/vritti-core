import {
  type NoAdditionalKeys,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type {
  WhatsappAccountSelectFields,
  WhatsappAccountSelectSort,
  WhatsappAccountSelectSource,
} from '@/schemas/whatsapp-accounts';

export type WhatsappAccountSelectorProps<
  TKeys extends string = never,
  TClearable extends boolean = false,
> = SelectorProps<
  WhatsappAccountSelectFields,
  TKeys,
  WhatsappAccountSelectSource,
  NoAdditionalKeys,
  TClearable,
  WhatsappAccountSelectSort
>;

const DEFAULTS: SelectorDefaults<
  WhatsappAccountSelectFields,
  NoAdditionalKeys,
  WhatsappAccountSelectSource,
  WhatsappAccountSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name' },
};

// A WhatsApp account picker with async search
export function WhatsappAccountSelector<TKeys extends string = never, TClearable extends boolean = false>({
  fieldKeys,
  ...props
}: WhatsappAccountSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      WhatsappAccountSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      WhatsappAccountSelectSource,
      TClearable,
      WhatsappAccountSelectSort
    >
      label="WhatsApp Account"
      placeholder="Select account"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="communications-api/select-api/whatsapp-accounts"
    />
  );
}
