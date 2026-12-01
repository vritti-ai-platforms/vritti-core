import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import {
  type CompanyPickerMode,
  CompanyPickerModeValues,
  type CompanySelectSort,
  type CompanySelectSource,
} from '@/schemas/companies';

export type CompanySelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
  NoSelectFields,
  TKeys,
  CompanySelectSource,
  NoAdditionalKeys,
  TClearable,
  CompanySelectSort
> & { mode?: CompanyPickerMode };

const DEFAULTS: SelectorDefaults<NoSelectFields, NoAdditionalKeys, CompanySelectSource, CompanySelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'displayName' },
};

// A company picker with async search; notSupplier mode offers only those not yet a supplier
export function CompanySelector<TKeys extends string = never, TClearable extends boolean = false>({
  fieldKeys,
  mode = CompanyPickerModeValues.PLAIN,
  ...props
}: CompanySelectorProps<TKeys, TClearable>) {
  return (
    <Select<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, CompanySelectSource, TClearable, CompanySelectSort>
      label="Company"
      placeholder="Search companies"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/companies"
      params={{ mode }}
    />
  );
}
