import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { CompanySelectSource } from '@/schemas/companies';

export type CompanySelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
  NoSelectFields,
  CompanySelectSource,
  TKeys,
  NoAdditionalKeys,
  TClearable
>;

const DEFAULTS: SelectorDefaults<NoSelectFields, CompanySelectSource, NoAdditionalKeys> = {
  fieldKeys: { valueKey: 'id', labelKey: 'displayName' },
};

// A company picker with async search
export function CompanySelector<TKeys extends string = never, TClearable extends boolean = false>({
  fieldKeys,
  ...props
}: CompanySelectorProps<TKeys, TClearable>) {
  return (
    <Select<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, CompanySelectSource, TClearable>
      label="Company"
      placeholder="Search companies"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/companies"
    />
  );
}
