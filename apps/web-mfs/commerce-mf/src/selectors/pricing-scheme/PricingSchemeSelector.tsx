import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { PricingSchemeSelectSort, PricingSchemeSelectSource } from '@/schemas/pricing';

export type PricingSchemeSelectorProps<
  TKeys extends string = never,
  TClearable extends boolean = false,
> = SelectorProps<
  NoSelectFields,
  TKeys,
  PricingSchemeSelectSource,
  NoAdditionalKeys,
  TClearable,
  PricingSchemeSelectSort
>;

const DEFAULTS: SelectorDefaults<NoSelectFields, NoAdditionalKeys, PricingSchemeSelectSource, PricingSchemeSelectSort> =
  {
    fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code' },
  };

// An active pricing scheme picker, each described by its code
export function PricingSchemeSelector<TKeys extends string = never, TClearable extends boolean = false>({
  fieldKeys,
  ...props
}: PricingSchemeSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      NoSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      PricingSchemeSelectSource,
      TClearable,
      PricingSchemeSelectSort
    >
      label="Pricing Scheme"
      placeholder="Select pricing scheme"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/pricing-schemes"
    />
  );
}
