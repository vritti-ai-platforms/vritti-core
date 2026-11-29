import {
  type NoAdditionalKeys,
  type NoSelectFields,
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorKeys,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import type { PurchaseSelectSource } from '@/schemas/purchases';

export type PurchaseFilterProps<TKeys extends string = never> = SelectorFilterProps<
  NoSelectFields,
  PurchaseSelectSource,
  TKeys
>;

const DEFAULTS: SelectorDefaults<NoSelectFields, PurchaseSelectSource, NoAdditionalKeys> = {
  fieldKeys: { valueKey: 'id', labelKey: 'purchaseNumber', descriptionKey: 'stage' },
};

// A filter by purchase with async search
export function PurchaseFilter<TKeys extends string = never>({ fieldKeys, ...props }: PurchaseFilterProps<TKeys>) {
  return (
    <SelectFilter<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, PurchaseSelectSource>
      name="purchaseId"
      label="Purchase"
      placeholder="Select purchase"
      {...selectorFilterProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/purchases"
    />
  );
}
PurchaseFilter.displayName = 'PurchaseFilter';
PurchaseFilter.defaultLabel = 'Purchase';
PurchaseFilter.defaultName = 'purchaseId';
