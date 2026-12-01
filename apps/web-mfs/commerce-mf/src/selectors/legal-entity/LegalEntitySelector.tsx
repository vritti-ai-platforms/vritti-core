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
  LegalEntityPickerModeValues,
  type LegalEntitySelectSort,
  type LegalEntitySelectSource,
} from '@/schemas/supplier-legal-entities';

type BaseProps<TKeys extends string, TClearable extends boolean> = SelectorProps<
  NoSelectFields,
  TKeys,
  LegalEntitySelectSource,
  NoAdditionalKeys,
  TClearable,
  LegalEntitySelectSort
>;

export type LegalEntitySelectorProps<TKeys extends string = never, TClearable extends boolean = false> =
  | (BaseProps<TKeys, TClearable> & { mode?: typeof LegalEntityPickerModeValues.PLAIN })
  | (BaseProps<TKeys, TClearable> & {
      mode: typeof LegalEntityPickerModeValues.NOT_EXTENDED_FOR_SUPPLIER;
      supplierId: string;
    });

const DEFAULTS: SelectorDefaults<NoSelectFields, NoAdditionalKeys, LegalEntitySelectSource, LegalEntitySelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code' },
};

// A legal entity picker over the organization's; notExtendedForSupplier mode offers only those the supplier can still
// be extended to
export function LegalEntitySelector<TKeys extends string = never, TClearable extends boolean = false>(
  props: LegalEntitySelectorProps<TKeys, TClearable>,
) {
  if (props.mode === LegalEntityPickerModeValues.NOT_EXTENDED_FOR_SUPPLIER) {
    const { mode, supplierId, fieldKeys, ...rest } = props;
    return (
      <Select<
        NoSelectFields,
        SelectorKeys<TKeys, NoAdditionalKeys>,
        LegalEntitySelectSource,
        TClearable,
        LegalEntitySelectSort
      >
        label="Legal Entity"
        placeholder="Select legal entity"
        searchable
        {...selectorProps(DEFAULTS, fieldKeys)}
        {...rest}
        optionsEndpoint="select-api/legal-entities"
        params={{ mode, supplierId }}
      />
    );
  }
  const { mode, fieldKeys, ...rest } = props;
  return (
    <Select<
      NoSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      LegalEntitySelectSource,
      TClearable,
      LegalEntitySelectSort
    >
      label="Legal Entity"
      placeholder="Select legal entity"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...rest}
      optionsEndpoint="select-api/legal-entities"
      params={{ mode: mode ?? LegalEntityPickerModeValues.PLAIN }}
    />
  );
}
