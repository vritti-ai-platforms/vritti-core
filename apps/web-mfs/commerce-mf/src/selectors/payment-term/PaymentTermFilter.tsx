import {
  type NoAdditionalKeys,
  type NoSelectFields,
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorKeys,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import type { PaymentTermSelectSource } from '@/schemas/payment-terms';

export type PaymentTermFilterProps<TKeys extends string = never> = SelectorFilterProps<
  NoSelectFields,
  PaymentTermSelectSource,
  TKeys
>;

const DEFAULTS: SelectorDefaults<NoSelectFields, PaymentTermSelectSource, NoAdditionalKeys> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name' },
};

// A filter by payment term with async search
export function PaymentTermFilter<TKeys extends string = never>({
  fieldKeys,
  ...props
}: PaymentTermFilterProps<TKeys>) {
  return (
    <SelectFilter<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, PaymentTermSelectSource>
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
