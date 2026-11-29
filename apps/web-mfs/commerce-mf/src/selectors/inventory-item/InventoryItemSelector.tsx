import type { SelectedOption, SelectorKeys } from '@vritti/quantum-ui/Select';
import {
  Select,
  SelectFilter,
  type SelectorDefaults,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import { useState } from 'react';
import {
  InventoryItemPickerModeValues,
  type InventoryItemSelectSource,
  type InventoryItemUnitFields,
  purchasableStatusFilterOptions,
  type SiteInventoryItemFields,
  StockStatusFilterValues,
  type SupplierSiteInventoryItemFields,
} from '@/schemas/inventory-items';
import { CategoryFilter } from '@/selectors/category';
import { InventoryItemStockOptionRow } from './InventoryItemStockOptionRow';

const UNIT_KEYS = 'uomSymbol,allowDecimal' as const;

const SITE_KEYS =
  `${UNIT_KEYS},onHand,siteItemStatus,blockedReason,replenishment,safetyStock,reorderPoint,maxStock,stockStatus,stockValueMinor,stockValue,locations,onPoPrimaryQty,requestedPrimaryQty,displayUnitRatios,display` as const;

const SUPPLIER_SITE_KEYS = `${SITE_KEYS},suppliedBySupplier,supplierItemsRequired` as const;

const FIELD_KEYS = { valueKey: 'id', labelKey: 'name', groupIdKey: 'categoryId' } as const;

export type InventoryItemOption = SelectedOption<InventoryItemUnitFields, typeof UNIT_KEYS>;

export type SiteInventoryItemOption = SelectedOption<SiteInventoryItemFields, typeof SITE_KEYS>;

export type SupplierSiteInventoryItemOption = SelectedOption<
  SupplierSiteInventoryItemFields,
  typeof SUPPLIER_SITE_KEYS
>;

export type InventoryItemSelectorProps<TKeys extends string = never, TClearable extends boolean = false> =
  | (SelectorProps<InventoryItemUnitFields, InventoryItemSelectSource, TKeys, typeof UNIT_KEYS, TClearable> & {
      mode?: typeof InventoryItemPickerModeValues.PLAIN;
      newForSupplierId?: string;
      notAtSiteId?: string;
    })
  | (SelectorProps<SiteInventoryItemFields, InventoryItemSelectSource, TKeys, typeof SITE_KEYS, TClearable> & {
      mode: typeof InventoryItemPickerModeValues.AT_SITE;
      siteId: string;
      notOnPurchaseId?: string;
    })
  | (SelectorProps<
      SupplierSiteInventoryItemFields,
      InventoryItemSelectSource,
      TKeys,
      typeof SUPPLIER_SITE_KEYS,
      TClearable
    > & {
      mode: typeof InventoryItemPickerModeValues.FOR_SUPPLIER;
      siteId: string;
      supplierId: string;
    });

const PLAIN_DEFAULTS: SelectorDefaults<InventoryItemUnitFields, InventoryItemSelectSource, typeof UNIT_KEYS> = {
  fieldKeys: { ...FIELD_KEYS, additionalKeys: UNIT_KEYS },
};

// The atSite defaults: each item drawn with its stock at the site, what is on purchases being on other ones when the
// picker leaves out a purchase's items
function siteDefaults(
  onOtherPurchases: boolean,
): SelectorDefaults<SiteInventoryItemFields, InventoryItemSelectSource, typeof SITE_KEYS> {
  return {
    fieldKeys: { ...FIELD_KEYS, additionalKeys: SITE_KEYS },
    rendering: { renderOption: (row) => <InventoryItemStockOptionRow {...row} onOtherPurchases={onOtherPurchases} /> },
  };
}

const SUPPLIER_SITE_DEFAULTS: SelectorDefaults<
  SupplierSiteInventoryItemFields,
  InventoryItemSelectSource,
  typeof SUPPLIER_SITE_KEYS
> = {
  fieldKeys: { ...FIELD_KEYS, additionalKeys: SUPPLIER_SITE_KEYS },
  rendering: {
    renderOption: (row) => (
      <InventoryItemStockOptionRow {...row} suppliedBySupplier={row.option.additionals.suppliedBySupplier} />
    ),
  },
};

// An inventory item picker grouped by category. Plain mode lists the items with their primary unit; atSite lists the
// items a site carries, each with its stock and levels there, narrowed by category and status — starting at the ones
// that need a purchase, and never at no status at all — the ones it has blocked buying coming disabled; forSupplier does
// the same for a supplier, marking the items it has set up at the site and leaving out those the site buys only from
// suppliers set up for them
export function InventoryItemSelector<TKeys extends string = never, TClearable extends boolean = false>(
  props: InventoryItemSelectorProps<TKeys, TClearable>,
) {
  const [stockStatus, setStockStatus] = useState<string[]>([StockStatusFilterValues.NEEDS_ORDERING]);
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const siteFilters = {
    ...(stockStatus.length > 0 ? { stockStatus: stockStatus.join(',') } : {}),
    ...(categoryIds.length > 0 ? { categoryIds: categoryIds.join(',') } : {}),
  };
  const header = (
    <div className="flex flex-wrap items-center gap-2 px-3 pb-2">
      <CategoryFilter
        name="categoryIds"
        placeholder="All"
        multiple
        mode="context"
        value={categoryIds}
        onChange={(result) => setCategoryIds(result ? [result.value].flat().map(String) : [])}
      />
      <SelectFilter
        name="stockStatus"
        label="Status"
        multiple
        clearable={false}
        mode="context"
        options={purchasableStatusFilterOptions}
        value={stockStatus}
        onChange={(result) => {
          // Unticking the last status keeps it: the picker always narrows by at least one
          const next = result ? [result.value].flat().map(String) : [];
          if (next.length > 0) setStockStatus(next);
        }}
      />
    </div>
  );

  if (props.mode === InventoryItemPickerModeValues.FOR_SUPPLIER) {
    const { mode, siteId, supplierId, fieldKeys, ...rest } = props;
    return (
      <Select<
        SupplierSiteInventoryItemFields,
        SelectorKeys<TKeys, typeof SUPPLIER_SITE_KEYS>,
        InventoryItemSelectSource,
        TClearable
      >
        label="Inventory Item"
        placeholder="Select inventory item"
        searchable
        header={header}
        {...selectorProps(SUPPLIER_SITE_DEFAULTS, fieldKeys)}
        {...rest}
        optionsEndpoint="commerce-api/select-api/inventory-items"
        params={{ mode, atSiteId: siteId, supplierId, ...siteFilters }}
      />
    );
  }
  if (props.mode === InventoryItemPickerModeValues.AT_SITE) {
    const { mode, siteId, notOnPurchaseId, fieldKeys, ...rest } = props;
    return (
      <Select<SiteInventoryItemFields, SelectorKeys<TKeys, typeof SITE_KEYS>, InventoryItemSelectSource, TClearable>
        label="Inventory Item"
        placeholder="Select inventory item"
        searchable
        header={header}
        {...selectorProps(siteDefaults(!!notOnPurchaseId), fieldKeys)}
        {...rest}
        optionsEndpoint="commerce-api/select-api/inventory-items"
        params={{ mode, atSiteId: siteId, ...(notOnPurchaseId ? { notOnPurchaseId } : {}), ...siteFilters }}
      />
    );
  }
  const { mode, newForSupplierId, notAtSiteId, fieldKeys, ...rest } = props;
  return (
    <Select<InventoryItemUnitFields, SelectorKeys<TKeys, typeof UNIT_KEYS>, InventoryItemSelectSource, TClearable>
      label="Inventory Item"
      placeholder="Select inventory item"
      searchable
      {...selectorProps(PLAIN_DEFAULTS, fieldKeys)}
      {...rest}
      optionsEndpoint="commerce-api/select-api/inventory-items"
      params={{
        mode: InventoryItemPickerModeValues.PLAIN,
        ...(newForSupplierId ? { excludeOnSupplierId: newForSupplierId } : {}),
        ...(notAtSiteId ? { notAtSiteId } : {}),
      }}
    />
  );
}
