import {
  ClearableSelect,
  type ClearableSelectorProps,
  type NoAdditionalKeys,
  type NoSelectFields,
  type SelectorDefaults,
  type SelectorKeys,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { PurchaseSelectSource } from '@/schemas/purchases';

export type PurchaseSelectorProps<
  TKeys extends string = never,
  TClearable extends boolean = true,
> = ClearableSelectorProps<NoSelectFields, PurchaseSelectSource, TKeys, NoAdditionalKeys, TClearable>;

const DEFAULTS: SelectorDefaults<NoSelectFields, PurchaseSelectSource, NoAdditionalKeys> = {
  fieldKeys: { valueKey: 'id', labelKey: 'purchaseNumber', descriptionKey: 'stage' },
};

// A clearable purchase picker, each described by its stage
export function PurchaseSelector<TKeys extends string = never, TClearable extends boolean = true>({
  fieldKeys,
  ...props
}: PurchaseSelectorProps<TKeys, TClearable>) {
  return (
    <ClearableSelect<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, PurchaseSelectSource, TClearable>
      label="Purchase"
      placeholder="Select purchase"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/purchases"
    />
  );
}
