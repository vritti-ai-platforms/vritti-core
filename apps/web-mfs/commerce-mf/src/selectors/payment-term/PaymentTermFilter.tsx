import {
  type NoAdditionalKeys,
  type NoSelectFields,
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorKeys,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import type { PaymentTermSelectSort, PaymentTermSelectSource } from '@/schemas/payment-terms';

export type PaymentTermFilterProps<
  TKeys extends string = never,
  TClearable extends boolean = true,
> = SelectorFilterProps<
  NoSelectFields,
  TKeys,
  PaymentTermSelectSource,
  NoAdditionalKeys,
  TClearable,
  PaymentTermSelectSort
>;

const DEFAULTS: SelectorDefaults<NoSelectFields, NoAdditionalKeys, PaymentTermSelectSource, PaymentTermSelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name' },
};

// A filter by payment term with async search
export function PaymentTermFilter<TKeys extends string = never, TClearable extends boolean = true>({
  fieldKeys,
  ...props
}: PaymentTermFilterProps<TKeys, TClearable>) {
  return (
    <SelectFilter<
      NoSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      PaymentTermSelectSource,
      TClearable,
      PaymentTermSelectSort
    >
      name="paymentTermId"
      label="Payment Term"
      placeholder="Select payment term"
      {...selectorFilterProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/payment-terms"
    />
  );
}
PaymentTermFilter.displayName = 'PaymentTermFilter';
PaymentTermFilter.defaultLabel = 'Payment Term';
PaymentTermFilter.defaultName = 'paymentTermId';
