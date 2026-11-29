import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { TaxClassSelectSort, TaxClassSelectSource } from '@/schemas/tax-classes';

export type TaxClassSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
  NoSelectFields,
  TKeys,
  TaxClassSelectSource,
  NoAdditionalKeys,
  TClearable,
  TaxClassSelectSort
>;

const DEFAULTS: SelectorDefaults<NoSelectFields, NoAdditionalKeys, TaxClassSelectSource, TaxClassSelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code' },
};

// A tax class picker, each described by its code; business-unit scoped server-side via RLS
export function TaxClassSelector<TKeys extends string = never, TClearable extends boolean = false>({
  fieldKeys,
  ...props
}: TaxClassSelectorProps<TKeys, TClearable>) {
  return (
    <Select<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, TaxClassSelectSource, TClearable, TaxClassSelectSort>
      label="Tax Class"
      placeholder="Select tax class"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/tax-classes"
    />
  );
}
