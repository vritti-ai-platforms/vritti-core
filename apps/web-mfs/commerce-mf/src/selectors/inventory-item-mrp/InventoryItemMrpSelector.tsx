import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import type { SelectedOption, SelectorKeys } from '@vritti/quantum-ui/Select';
import { Select, type SelectorDefaults, type SelectorProps, selectorProps } from '@vritti/quantum-ui/Select';
import {
  InventoryItemMrpPickerModeValues,
  type InventoryItemMrpSelectFields,
  type InventoryItemMrpSelectSort,
  type InventoryItemMrpSelectSource,
} from '@/schemas/inventory-item-mrp';

export const MRP_ADDITIONAL_KEYS = 'amount,currencyCode,uomSymbol,amountLabel' as const;

export type InventoryItemMrpOption = SelectedOption<InventoryItemMrpSelectFields, typeof MRP_ADDITIONAL_KEYS>;

export type InventoryItemMrpSelectorProps<TKeys extends string = never, TClearable extends boolean = false> =
  | (SelectorProps<
      InventoryItemMrpSelectFields,
      TKeys,
      InventoryItemMrpSelectSource,
      typeof MRP_ADDITIONAL_KEYS,
      TClearable,
      InventoryItemMrpSelectSort
    > & {
      mode?: typeof InventoryItemMrpPickerModeValues.ITEM;
      inventoryItemId: string;
      uomId?: string;
      currencyCode?: CurrencyCode;
    })
  | (SelectorProps<
      InventoryItemMrpSelectFields,
      TKeys,
      InventoryItemMrpSelectSource,
      typeof MRP_ADDITIONAL_KEYS,
      TClearable,
      InventoryItemMrpSelectSort
    > & {
      mode: typeof InventoryItemMrpPickerModeValues.QUOTATION;
      quotationId: string;
      inventoryItemId: string;
      uomId: string;
    })
  | (SelectorProps<
      InventoryItemMrpSelectFields,
      TKeys,
      InventoryItemMrpSelectSource,
      typeof MRP_ADDITIONAL_KEYS,
      TClearable,
      InventoryItemMrpSelectSort
    > & {
      mode: typeof InventoryItemMrpPickerModeValues.VARIANT;
      variantId: string;
      currencyCode?: CurrencyCode;
      catalogId?: string;
    });

// Reads an MRP as the server words it: its amount in its currency per its pack unit
export function mrpLabel(_label: string, option: InventoryItemMrpOption): string {
  return option.additionals.amountLabel;
}

export const MRP_DEFAULTS: SelectorDefaults<
  InventoryItemMrpSelectFields,
  typeof MRP_ADDITIONAL_KEYS,
  InventoryItemMrpSelectSource,
  InventoryItemMrpSelectSort
> = {
  fieldKeys: { valueKey: 'id', additionalKeys: MRP_ADDITIONAL_KEYS },
  rendering: { transformLabel: mrpLabel },
};

// An MRP picker: item mode lists an inventory item's printed MRPs (in one unit when given), variant mode the ones a
// variant's bill of materials could be listed at, hiding those a catalog already lists it at; quotation mode an item's
// MRPs in one unit and the quotation's currency that the quotation doesn't quote yet
export function InventoryItemMrpSelector<TKeys extends string = never, TClearable extends boolean = false>(
  props: InventoryItemMrpSelectorProps<TKeys, TClearable>,
) {
  if (props.mode === InventoryItemMrpPickerModeValues.VARIANT) {
    const { mode, variantId, currencyCode, catalogId, fieldKeys, ...rest } = props;
    return (
      <Select<
        InventoryItemMrpSelectFields,
        SelectorKeys<TKeys, typeof MRP_ADDITIONAL_KEYS>,
        InventoryItemMrpSelectSource,
        TClearable,
        InventoryItemMrpSelectSort
      >
        label="MRPs"
        placeholder="Any batch"
        {...selectorProps(MRP_DEFAULTS, fieldKeys)}
        {...rest}
        optionsEndpoint="commerce-api/select-api/inventory-item-mrps"
        params={{
          mode,
          variantId,
          ...(currencyCode ? { currencyCode } : {}),
          ...(catalogId ? { catalogId } : {}),
        }}
      />
    );
  }
  if (props.mode === InventoryItemMrpPickerModeValues.QUOTATION) {
    const { mode, quotationId, inventoryItemId, uomId, fieldKeys, ...rest } = props;
    return (
      <Select<
        InventoryItemMrpSelectFields,
        SelectorKeys<TKeys, typeof MRP_ADDITIONAL_KEYS>,
        InventoryItemMrpSelectSource,
        TClearable,
        InventoryItemMrpSelectSort
      >
        label="MRPs"
        placeholder="Any batch"
        {...selectorProps(MRP_DEFAULTS, fieldKeys)}
        {...rest}
        optionsEndpoint="commerce-api/select-api/inventory-item-mrps"
        params={{ mode, quotationId, inventoryItemId, uomId }}
      />
    );
  }
  const { mode, inventoryItemId, uomId, currencyCode, fieldKeys, ...rest } = props;
  return (
    <Select<
      InventoryItemMrpSelectFields,
      SelectorKeys<TKeys, typeof MRP_ADDITIONAL_KEYS>,
      InventoryItemMrpSelectSource,
      TClearable,
      InventoryItemMrpSelectSort
    >
      label="MRPs"
      placeholder="Any batch"
      {...selectorProps(MRP_DEFAULTS, fieldKeys)}
      {...rest}
      optionsEndpoint="commerce-api/select-api/inventory-item-mrps"
      params={{
        mode: InventoryItemMrpPickerModeValues.ITEM,
        inventoryItemId,
        ...(uomId ? { uomId } : {}),
        ...(currencyCode ? { currencyCode } : {}),
      }}
    />
  );
}
