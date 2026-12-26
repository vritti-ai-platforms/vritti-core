import type { SelectedOption, SelectorKeys } from '@vritti/quantum-ui/Select';
import { Select, type SelectorDefaults, type SelectorProps, selectorProps } from '@vritti/quantum-ui/Select';
import {
  type ItemUnitSelectFields,
  type ItemUnitSelectSort,
  type UomKind,
  UomPickerModeValues,
  type UomSelectFields,
  type UomSelectSort,
  type UomSelectSource,
} from '@/schemas/uom';
import type { UomMeasure } from '@/schemas/uom-dimensions';

const ADDITIONAL_KEYS = 'symbol,allowDecimal' as const;

const ITEM_UNIT_KEYS = `${ADDITIONAL_KEYS},primaryUomQty,uomQty` as const;

const FIELD_KEYS = { valueKey: 'id', labelKey: 'name', groupIdKey: 'dimensionId' } as const;

export type UomOption = SelectedOption<UomSelectFields, typeof ADDITIONAL_KEYS>;

export type ItemUomOption = SelectedOption<ItemUnitSelectFields, typeof ITEM_UNIT_KEYS>;

type UnitProps<TKeys extends string, TClearable extends boolean> = SelectorProps<
  UomSelectFields,
  TKeys,
  UomSelectSource,
  typeof ADDITIONAL_KEYS,
  TClearable,
  UomSelectSort
>;

export type UomSelectorProps<TKeys extends string = never, TClearable extends boolean = false> =
  | (UnitProps<TKeys, TClearable> & {
      mode?: typeof UomPickerModeValues.UNITS;
      dimensionId?: string;
      kind?: UomKind;
      // Only the units of the organization's weights, or of its volumes
      measure?: UomMeasure;
      excludeId?: string;
    })
  | (SelectorProps<
      ItemUnitSelectFields,
      TKeys,
      UomSelectSource,
      typeof ITEM_UNIT_KEYS,
      TClearable,
      ItemUnitSelectSort
    > & {
      mode: typeof UomPickerModeValues.ITEM_UNITS;
      inventoryItemId: string;
    })
  | (UnitProps<TKeys, TClearable> & {
      mode: typeof UomPickerModeValues.SUPPLIER_UNITS;
      inventoryItemId: string;
      supplierId: string;
    })
  | (UnitProps<TKeys, TClearable> & {
      mode: typeof UomPickerModeValues.NEW_SUPPLIER_UNITS;
      inventoryItemId: string;
      supplierId: string;
      // The supplier item being edited, whose own unit stays listed
      supplierItemId?: string;
    })
  | (UnitProps<TKeys, TClearable> & {
      mode: typeof UomPickerModeValues.QUOTATION;
      quotationId: string;
      inventoryItemId: string;
    });

const UNITS_DEFAULTS: SelectorDefaults<UomSelectFields, typeof ADDITIONAL_KEYS, UomSelectSource, UomSelectSort> = {
  fieldKeys: { ...FIELD_KEYS, additionalKeys: ADDITIONAL_KEYS },
};

const ITEM_UNITS_DEFAULTS: SelectorDefaults<
  ItemUnitSelectFields,
  typeof ITEM_UNIT_KEYS,
  UomSelectSource,
  ItemUnitSelectSort
> = {
  fieldKeys: { ...FIELD_KEYS, additionalKeys: ITEM_UNIT_KEYS },
};

// Picks a unit, grouped by dimension, from the mode's list: units, an item's units, or a supplier's or quotation's
export function UomSelector<TKeys extends string = never, TClearable extends boolean = false>(
  props: UomSelectorProps<TKeys, TClearable>,
) {
  if (props.mode === UomPickerModeValues.ITEM_UNITS) {
    const { mode, inventoryItemId, fieldKeys, ...rest } = props;
    return (
      <Select<
        ItemUnitSelectFields,
        SelectorKeys<TKeys, typeof ITEM_UNIT_KEYS>,
        UomSelectSource,
        TClearable,
        ItemUnitSelectSort
      >
        label="Unit of Measure"
        placeholder="Select unit"
        searchable
        {...selectorProps(ITEM_UNITS_DEFAULTS, fieldKeys)}
        {...rest}
        optionsEndpoint="commerce-api/select-api/uom"
        params={{ mode, inventoryItemId }}
      />
    );
  }
  if (props.mode === UomPickerModeValues.NEW_SUPPLIER_UNITS) {
    const { mode, inventoryItemId, supplierId, supplierItemId, fieldKeys, ...rest } = props;
    return (
      <Select<UomSelectFields, SelectorKeys<TKeys, typeof ADDITIONAL_KEYS>, UomSelectSource, TClearable, UomSelectSort>
        label="Unit of Measure"
        placeholder="Select unit"
        searchable
        {...selectorProps(UNITS_DEFAULTS, fieldKeys)}
        {...rest}
        optionsEndpoint="commerce-api/select-api/uom"
        params={{ mode, inventoryItemId, supplierId, ...(supplierItemId && { supplierItemId }) }}
      />
    );
  }
  if (props.mode === UomPickerModeValues.SUPPLIER_UNITS) {
    const { mode, inventoryItemId, supplierId, fieldKeys, ...rest } = props;
    return (
      <Select<UomSelectFields, SelectorKeys<TKeys, typeof ADDITIONAL_KEYS>, UomSelectSource, TClearable, UomSelectSort>
        label="Unit of Measure"
        placeholder="Select unit"
        searchable
        {...selectorProps(UNITS_DEFAULTS, fieldKeys)}
        {...rest}
        optionsEndpoint="commerce-api/select-api/uom"
        params={{ mode, inventoryItemId, supplierId }}
      />
    );
  }
  if (props.mode === UomPickerModeValues.QUOTATION) {
    const { mode, quotationId, inventoryItemId, fieldKeys, ...rest } = props;
    return (
      <Select<UomSelectFields, SelectorKeys<TKeys, typeof ADDITIONAL_KEYS>, UomSelectSource, TClearable, UomSelectSort>
        label="Unit of Measure"
        placeholder="Select unit"
        searchable
        {...selectorProps(UNITS_DEFAULTS, fieldKeys)}
        {...rest}
        optionsEndpoint="commerce-api/select-api/uom"
        params={{ mode, quotationId, inventoryItemId }}
      />
    );
  }
  const { mode, dimensionId, kind, measure, excludeId, fieldKeys, ...rest } = props;
  return (
    <Select<UomSelectFields, SelectorKeys<TKeys, typeof ADDITIONAL_KEYS>, UomSelectSource, TClearable, UomSelectSort>
      label="Unit of Measure"
      placeholder="Select unit"
      searchable
      {...selectorProps(UNITS_DEFAULTS, fieldKeys)}
      {...rest}
      optionsEndpoint="commerce-api/select-api/uom"
      params={{
        mode: UomPickerModeValues.UNITS,
        ...(dimensionId ? { dimensionId } : {}),
        ...(kind ? { kind } : {}),
        ...(measure ? { measure } : {}),
        ...(excludeId ? { excludeIds: excludeId } : {}),
      }}
    />
  );
}
