import {
  type NoAdditionalKeys,
  type NoSelectFields,
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorKeys,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import type { LegalEntitySelectSort, LegalEntitySelectSource } from '@/schemas/supplier-le-enrollments';

export type LegalEntityFilterProps<
  TKeys extends string = never,
  TClearable extends boolean = true,
> = SelectorFilterProps<
  NoSelectFields,
  TKeys,
  LegalEntitySelectSource,
  NoAdditionalKeys,
  TClearable,
  LegalEntitySelectSort
>;

const DEFAULTS: SelectorDefaults<NoSelectFields, NoAdditionalKeys, LegalEntitySelectSource, LegalEntitySelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code' },
};

// A filter by the organization's legal entities
export function LegalEntityFilter<TKeys extends string = never, TClearable extends boolean = true>({
  fieldKeys,
  ...props
}: LegalEntityFilterProps<TKeys, TClearable>) {
  return (
    <SelectFilter<
      NoSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      LegalEntitySelectSource,
      TClearable,
      LegalEntitySelectSort
    >
      name="legalEntityId"
      label="Legal Entity"
      placeholder="Select legal entity"
      {...selectorFilterProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="select-api/legal-entities"
    />
  );
}
LegalEntityFilter.displayName = 'LegalEntityFilter';
LegalEntityFilter.defaultLabel = 'Legal Entity';
LegalEntityFilter.defaultName = 'legalEntityId';
