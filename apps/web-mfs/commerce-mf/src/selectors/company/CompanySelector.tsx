import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectedOption,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import {
  CompanyPickerModeValues,
  type CompanySelectSort,
  type CompanySelectSource,
  type LegalEntityCompanySelectFields,
} from '@/schemas/companies';

const LEGAL_ENTITY_KEYS = 'legalEntityId' as const;

export type LegalEntityCompanyOption = SelectedOption<LegalEntityCompanySelectFields, typeof LEGAL_ENTITY_KEYS>;

export type CompanySelectorProps<TKeys extends string = never, TClearable extends boolean = false> =
  | (SelectorProps<NoSelectFields, TKeys, CompanySelectSource, NoAdditionalKeys, TClearable, CompanySelectSort> & {
      mode?: typeof CompanyPickerModeValues.PLAIN | typeof CompanyPickerModeValues.NOT_SUPPLIER;
    })
  | (SelectorProps<
      LegalEntityCompanySelectFields,
      TKeys,
      CompanySelectSource,
      typeof LEGAL_ENTITY_KEYS,
      TClearable,
      CompanySelectSort
    > & { mode: typeof CompanyPickerModeValues.LEGAL_ENTITY });

const DEFAULTS: SelectorDefaults<NoSelectFields, NoAdditionalKeys, CompanySelectSource, CompanySelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'displayName' },
};

const LEGAL_ENTITY_DEFAULTS: SelectorDefaults<
  LegalEntityCompanySelectFields,
  typeof LEGAL_ENTITY_KEYS,
  CompanySelectSource,
  CompanySelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'displayName', additionalKeys: LEGAL_ENTITY_KEYS },
};

// A company picker with async search; notSupplier mode offers only those not yet a supplier, legalEntity mode the
// companies that are our legal entities, each with its legal entity
export function CompanySelector<TKeys extends string = never, TClearable extends boolean = false>(
  props: CompanySelectorProps<TKeys, TClearable>,
) {
  if (props.mode === CompanyPickerModeValues.LEGAL_ENTITY) {
    const { mode, fieldKeys, ...rest } = props;
    return (
      <Select<
        LegalEntityCompanySelectFields,
        SelectorKeys<TKeys, typeof LEGAL_ENTITY_KEYS>,
        CompanySelectSource,
        TClearable,
        CompanySelectSort
      >
        label="Legal Entity"
        placeholder="Select a legal entity"
        searchable
        {...selectorProps(LEGAL_ENTITY_DEFAULTS, fieldKeys)}
        {...rest}
        optionsEndpoint="commerce-api/select-api/companies"
        params={{ mode }}
      />
    );
  }
  const { mode = CompanyPickerModeValues.PLAIN, fieldKeys, ...rest } = props;
  return (
    <Select<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, CompanySelectSource, TClearable, CompanySelectSort>
      label="Company"
      placeholder="Search companies"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...rest}
      optionsEndpoint="commerce-api/select-api/companies"
      params={{ mode }}
    />
  );
}
