import type { SelectedOption, SelectorKeys } from '@vritti/quantum-ui/Select';
import { Select, type SelectorDefaults, type SelectorProps, selectorProps } from '@vritti/quantum-ui/Select';
import {
  type ItemUnitSelectFields,
  type ItemUnitSelectSort,
  UomPickerModeValues,
  type UomSelectFields,
  type UomSelectSort,
  type UomSelectSource,
} from '@/schemas/uom';

const ADDITIONAL_KEYS = 'symbol,allowDecimal' as const;

const ITEM_UNIT_KEYS = `${ADDITIONAL_KEYS},primaryUomQty,uomQty` as const;

const FIELD_KEYS = { valueKey: 'id', labelKey: 'name', groupIdKey: 'dimensionId' } as const;

export type UomOption = SelectedOption<UomSelectFields, typeof ADDITIONAL_KEYS>;

export type ItemUomOption = SelectedOption<ItemUnitSelectFields, typeof ITEM_UNIT_KEYS>;

export type UomSelectorProps<TKeys extends string = never, TClearable extends boolean = false> =
  | (SelectorProps<UomSelectFields, TKeys, UomSelectSource, typeof ADDITIONAL_KEYS, TClearable, UomSelectSort> & {
      mode?: typeof UomPickerModeValues.UNITS;
      inventoryItemId?: string;
      soldBySupplierId?: string;
      newForSupplierId?: string;
      baseOnly?: boolean;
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

// A unit picker grouped by dimension. Units mode lists every unit, or an item's units when given one: those a supplier
// sells it in, or those a supplier has no item for yet; itemUnits mode lists an item's units with each one's size against
// the item's primary unit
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
  const { mode, inventoryItemId, soldBySupplierId, newForSupplierId, baseOnly, excludeId, fieldKeys, ...rest } = props;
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
        ...(inventoryItemId
          ? {
              inventoryItemId,
              ...(soldBySupplierId ? { soldBySupplierId } : {}),
              ...(newForSupplierId ? { supplierId: newForSupplierId } : {}),
            }
          : {}),
        ...(baseOnly ? { baseOnly: true } : {}),
        ...(excludeId ? { excludeIds: excludeId } : {}),
      }}
    />
  );
}
