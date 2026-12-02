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
  PurchasingOrganizationPickerModeValues,
  type PurchasingOrganizationSelectSort,
  type PurchasingOrganizationSelectSource,
} from '@/schemas/supplier-po-enrollments';

type BaseProps<TKeys extends string, TClearable extends boolean> = SelectorProps<
  NoSelectFields,
  TKeys,
  PurchasingOrganizationSelectSource,
  NoAdditionalKeys,
  TClearable,
  PurchasingOrganizationSelectSort
>;

export type PurchasingOrganizationSelectorProps<TKeys extends string = never, TClearable extends boolean = false> =
  | (BaseProps<TKeys, TClearable> & { mode?: typeof PurchasingOrganizationPickerModeValues.PLAIN })
  | (BaseProps<TKeys, TClearable> & {
      mode: typeof PurchasingOrganizationPickerModeValues.NOT_ENROLLED_FOR_SUPPLIER;
      supplierId: string;
    });

const DEFAULTS: SelectorDefaults<
  NoSelectFields,
  NoAdditionalKeys,
  PurchasingOrganizationSelectSource,
  PurchasingOrganizationSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code' },
};

// A purchasing organization picker over those the workspace reads; notEnrolledForSupplier mode offers only those the
// supplier can still be enrolled in
export function PurchasingOrganizationSelector<TKeys extends string = never, TClearable extends boolean = false>(
  props: PurchasingOrganizationSelectorProps<TKeys, TClearable>,
) {
  if (props.mode === PurchasingOrganizationPickerModeValues.NOT_ENROLLED_FOR_SUPPLIER) {
    const { mode, supplierId, fieldKeys, ...rest } = props;
    return (
      <Select<
        NoSelectFields,
        SelectorKeys<TKeys, NoAdditionalKeys>,
        PurchasingOrganizationSelectSource,
        TClearable,
        PurchasingOrganizationSelectSort
      >
        label="Purchasing Org"
        placeholder="Select purchasing org"
        searchable
        {...selectorProps(DEFAULTS, fieldKeys)}
        {...rest}
        optionsEndpoint="select-api/purchasing-organizations"
        params={{ mode, supplierId }}
      />
    );
  }
  const { mode, fieldKeys, ...rest } = props;
  return (
    <Select<
      NoSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      PurchasingOrganizationSelectSource,
      TClearable,
      PurchasingOrganizationSelectSort
    >
      label="Purchasing Org"
      placeholder="Select purchasing org"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...rest}
      optionsEndpoint="select-api/purchasing-organizations"
      params={{ mode: mode ?? PurchasingOrganizationPickerModeValues.PLAIN }}
    />
  );
}
