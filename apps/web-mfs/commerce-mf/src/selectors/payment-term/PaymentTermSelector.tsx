import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { PaymentTermSelectSource } from '@/schemas/payment-terms';

export type PaymentTermSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
  NoSelectFields,
  PaymentTermSelectSource,
  TKeys,
  NoAdditionalKeys,
  TClearable
> & {
  allowUnpublished?: boolean;
};

const DEFAULTS: SelectorDefaults<NoSelectFields, PaymentTermSelectSource, NoAdditionalKeys> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name' },
};

// A published payment term picker; `allowUnpublished` lists drafts too, for navigation only
export function PaymentTermSelector<TKeys extends string = never, TClearable extends boolean = false>({
  allowUnpublished,
  fieldKeys,
  ...props
}: PaymentTermSelectorProps<TKeys, TClearable>) {
  return (
    <Select<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, PaymentTermSelectSource, TClearable>
      label="Payment Term"
      placeholder="Select payment term"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/payment-terms"
      params={allowUnpublished ? { allowUnpublished: true } : {}}
    />
  );
}
