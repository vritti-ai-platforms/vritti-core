import { Select, type SelectedOption, type SelectProps } from '@vritti/quantum-ui/Select';
import type { DistributiveOmit } from '@vritti/quantum-ui/types/utility';
import { forwardRef } from 'react';
import { UomPickerModeValues, type UomSelectFields } from '@/schemas/uom';

const ADDITIONAL_KEYS = 'symbol,allowDecimal' as const;

const ITEM_UNIT_KEYS = `${ADDITIONAL_KEYS},primaryUomQty,uomQty` as const;

// A unit picker's option: the unit's symbol and whether it takes decimals
export type UomOption = SelectedOption<UomSelectFields, typeof ADDITIONAL_KEYS>;

// An item unit picker's option: the plain fields and the unit's size against the item's primary unit
export type ItemUomOption = SelectedOption<UomSelectFields, typeof ITEM_UNIT_KEYS>;

type UomPickerProps<TKeys extends string> = DistributiveOmit<
  SelectProps<UomSelectFields, TKeys>,
  'optionsEndpoint' | 'fieldKeys' | 'options' | 'params'
>;

// Units mode lists every unit, or an item's units when given one: those a supplier sells it in, or those a supplier has no
// item for yet; itemUnits mode lists an item's units with each one's size against the item's primary unit
export type UomSelectorProps =
  | (UomPickerProps<typeof ADDITIONAL_KEYS> & {
      mode?: typeof UomPickerModeValues.UNITS;
      // Lists only the units this item transacts in
      inventoryItemId?: string;
      // With the item, only the units this supplier sells it in
      soldBySupplierId?: string;
      // With the item, only the units this supplier has no item for yet
      newForSupplierId?: string;
      // Lists only base units
      baseOnly?: boolean;
      // Leaves this unit out
      excludeId?: string;
    })
  | (UomPickerProps<typeof ITEM_UNIT_KEYS> & { mode: typeof UomPickerModeValues.ITEM_UNITS; inventoryItemId: string });

const FIELD_KEYS = { valueKey: 'id', labelKey: 'name', groupIdKey: 'dimensionId' } as const;

// Pre-configured Select for unit of measure selection, grouped by dimension
export const UomSelector = forwardRef<HTMLButtonElement, UomSelectorProps>((props, ref) => {
  if (props.mode === UomPickerModeValues.ITEM_UNITS) {
    const { mode, inventoryItemId, ...rest } = props;
    return (
      <Select<UomSelectFields, typeof ITEM_UNIT_KEYS>
        ref={ref}
        label="Unit of Measure"
        placeholder="Select unit"
        searchable
        optionsEndpoint="commerce-api/select-api/uom"
        {...rest}
        params={{ inventoryItemId }}
        fieldKeys={{ ...FIELD_KEYS, additionalKeys: ITEM_UNIT_KEYS }}
      />
    );
  }
  const { mode, inventoryItemId, soldBySupplierId, newForSupplierId, baseOnly, excludeId, ...rest } = props;
  return (
    <Select<UomSelectFields, typeof ADDITIONAL_KEYS>
      ref={ref}
      label="Unit of Measure"
      placeholder="Select unit"
      searchable
      optionsEndpoint="commerce-api/select-api/uom"
      {...rest}
      params={{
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
      fieldKeys={{ ...FIELD_KEYS, additionalKeys: ADDITIONAL_KEYS }}
    />
  );
});
UomSelector.displayName = 'UomSelector';
