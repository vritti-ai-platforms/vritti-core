import { useContextState } from '@vritti/quantum-ui/ContextBar';
import { filter } from '@vritti/quantum-ui/filter';
import type { SelectedOption, SelectorKeys } from '@vritti/quantum-ui/Select';
import {
  Select,
  SelectFilter,
  type SelectorDefaults,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import {
  type InventoryItemFreeStockFields,
  InventoryItemPickerModeValues,
  type InventoryItemSelectSort,
  type InventoryItemSelectSource,
  type InventoryItemType,
  type InventoryItemUnitFields,
  purchasableStatusFilterOptions,
  type SiteInventoryItemFields,
  StockStatusFilterValues,
  type SupplierSiteInventoryItemFields,
} from '@/schemas/inventory-items';
import { CategoryFilter } from '@/selectors/category';
import { InventoryItemFreeStockOptionRow } from './InventoryItemFreeStockOptionRow';
import { InventoryItemStockOptionRow } from './InventoryItemStockOptionRow';

const UNIT_KEYS = 'uomSymbol,allowDecimal' as const;

const FREE_STOCK_KEYS = `${UNIT_KEYS},freeStock` as const;

const SITE_KEYS =
  `${UNIT_KEYS},onHand,siteItemStatus,blockedReason,replenishment,safetyStock,reorderPoint,maxStock,stockStatus,stockValueMinor,stockValue,locations,inTransit,onPoPrimaryQty,requestedPrimaryQty,incomingTransferPrimaryQty,committedPrimaryQty,displayUnitRatios,display` as const;

const SUPPLIER_SITE_KEYS = `${SITE_KEYS},suppliedBySupplier,sourcingRulesRequired` as const;

const FIELD_KEYS = { valueKey: 'id', labelKey: 'name', groupIdKey: 'categoryId' } as const;

const SITE_FILTER_DEFAULTS = [filter('stockStatus').isAnyOf([StockStatusFilterValues.NEEDS_ORDERING])];

export type InventoryItemOption = SelectedOption<InventoryItemUnitFields, typeof UNIT_KEYS>;

export type FreeStockInventoryItemOption = SelectedOption<InventoryItemFreeStockFields, typeof FREE_STOCK_KEYS>;

export type SiteInventoryItemOption = SelectedOption<SiteInventoryItemFields, typeof SITE_KEYS>;

export type SupplierSiteInventoryItemOption = SelectedOption<
  SupplierSiteInventoryItemFields,
  typeof SUPPLIER_SITE_KEYS
>;

type PlainInputs = {
  mode?: typeof InventoryItemPickerModeValues.PLAIN;
  newForSupplierId?: string;
  notAtSiteId?: string;
  // Only the items this site carries, e.g. those its order can take
  atSiteId?: string;
  // Leaves out the items already on this order, e.g. those staff add to it
  notOnOrderId?: string;
  // Only the items of these types, e.g. the packaging an order goes out in
  types?: InventoryItemType[];
};

export type InventoryItemSelectorProps<TKeys extends string = never, TClearable extends boolean = false> =
  | (SelectorProps<
      InventoryItemUnitFields,
      TKeys,
      InventoryItemSelectSource,
      typeof UNIT_KEYS,
      TClearable,
      InventoryItemSelectSort
    > &
      PlainInputs & { stockAtSiteId?: undefined })
  | (SelectorProps<
      InventoryItemFreeStockFields,
      TKeys,
      InventoryItemSelectSource,
      typeof FREE_STOCK_KEYS,
      TClearable,
      InventoryItemSelectSort
    > &
      PlainInputs & {
        // The site whose free stock each item shows, e.g. where an order is packed
        stockAtSiteId: string;
      })
  | (SelectorProps<
      SiteInventoryItemFields,
      TKeys,
      InventoryItemSelectSource,
      typeof SITE_KEYS,
      TClearable,
      InventoryItemSelectSort
    > & {
      mode: typeof InventoryItemPickerModeValues.AT_SITE;
      // Lists nothing until the site is known
      siteId: string | undefined;
      notOnPurchaseId?: string;
      stockAtSiteId?: undefined;
    })
  | (SelectorProps<
      SupplierSiteInventoryItemFields,
      TKeys,
      InventoryItemSelectSource,
      typeof SUPPLIER_SITE_KEYS,
      TClearable,
      InventoryItemSelectSort
    > & {
      mode: typeof InventoryItemPickerModeValues.FOR_SUPPLIER;
      siteId: string;
      supplierId: string;
      stockAtSiteId?: undefined;
    })
  | (SelectorProps<
      InventoryItemUnitFields,
      TKeys,
      InventoryItemSelectSource,
      typeof UNIT_KEYS,
      TClearable,
      InventoryItemSelectSort
    > & {
      mode: typeof InventoryItemPickerModeValues.QUOTATION;
      quotationId: string;
      stockAtSiteId?: undefined;
    });

const PLAIN_DEFAULTS: SelectorDefaults<
  InventoryItemUnitFields,
  typeof UNIT_KEYS,
  InventoryItemSelectSource,
  InventoryItemSelectSort
> = {
  fieldKeys: { ...FIELD_KEYS, additionalKeys: UNIT_KEYS },
};

const FREE_STOCK_DEFAULTS: SelectorDefaults<
  InventoryItemFreeStockFields,
  typeof FREE_STOCK_KEYS,
  InventoryItemSelectSource,
  InventoryItemSelectSort
> = {
  fieldKeys: { ...FIELD_KEYS, descriptionKey: 'sku', additionalKeys: FREE_STOCK_KEYS },
  rendering: { renderOption: (row) => <InventoryItemFreeStockOptionRow {...row} /> },
};

// The plain mode's params: the supplier and site the items are new for, the site that carries them, the order they are
// not on yet and the types they are of, when given
function plainParams({ newForSupplierId, notAtSiteId, atSiteId, notOnOrderId, types }: Omit<PlainInputs, 'mode'>) {
  return {
    mode: InventoryItemPickerModeValues.PLAIN,
    ...(newForSupplierId ? { excludeOnSupplierId: newForSupplierId } : {}),
    ...(notAtSiteId ? { notAtSiteId } : {}),
    ...(atSiteId ? { atSiteId } : {}),
    ...(notOnOrderId ? { notOnOrderId } : {}),
    ...(types?.length ? { types: types.join(',') } : {}),
  };
}

// The atSite defaults: each item drawn with its stock at the site, what is on purchases being on other ones when the
// picker leaves out a purchase's items
function siteDefaults(
  onOtherPurchases: boolean,
): SelectorDefaults<SiteInventoryItemFields, typeof SITE_KEYS, InventoryItemSelectSource, InventoryItemSelectSort> {
  return {
    fieldKeys: { ...FIELD_KEYS, additionalKeys: SITE_KEYS },
    rendering: { renderOption: (row) => <InventoryItemStockOptionRow {...row} onOtherPurchases={onOtherPurchases} /> },
  };
}

const SUPPLIER_SITE_DEFAULTS: SelectorDefaults<
  SupplierSiteInventoryItemFields,
  typeof SUPPLIER_SITE_KEYS,
  InventoryItemSelectSource,
  InventoryItemSelectSort
> = {
  fieldKeys: { ...FIELD_KEYS, additionalKeys: SUPPLIER_SITE_KEYS },
  rendering: {
    renderOption: (row) => (
      <InventoryItemStockOptionRow {...row} suppliedBySupplier={row.option.additionals.suppliedBySupplier} />
    ),
  },
};

// An inventory item picker grouped by category. Plain mode lists the items with their primary unit — with a site named
// for stock, each drawn with its SKU and how much of it is free there; atSite lists the items a site carries, each with its stock
// and levels there, narrowed by category and status — starting at the ones that need a purchase each time the picker
// mounts, and never at no status at all — the ones it has blocked buying coming disabled; forSupplier does the same for
// a supplier, marking the items it has set up at the site and leaving out those the site buys only from suppliers set up
// for them; quotation lists the items with their primary unit that a quotation can take another line for
export function InventoryItemSelector<TKeys extends string = never, TClearable extends boolean = false>(
  props: InventoryItemSelectorProps<TKeys, TClearable>,
) {
  const siteFilters = useContextState({ defaultContext: SITE_FILTER_DEFAULTS });
  const header = (
    <div className="flex flex-wrap items-center gap-2 px-3 pb-2">
      <CategoryFilter name="categoryIds" placeholder="All" multiple mode="context" />
      <SelectFilter
        name="stockStatus"
        label="Status"
        multiple
        mode="context"
        options={purchasableStatusFilterOptions}
      />
    </div>
  );

  if (props.mode === InventoryItemPickerModeValues.FOR_SUPPLIER) {
    const { mode, siteId, supplierId, stockAtSiteId, fieldKeys, ...rest } = props;
    return (
      <Select<
        SupplierSiteInventoryItemFields,
        SelectorKeys<TKeys, typeof SUPPLIER_SITE_KEYS>,
        InventoryItemSelectSource,
        TClearable,
        InventoryItemSelectSort
      >
        label="Inventory Item"
        placeholder="Select inventory item"
        searchable
        header={header}
        context={siteFilters}
        {...selectorProps(SUPPLIER_SITE_DEFAULTS, fieldKeys)}
        {...rest}
        optionsEndpoint="commerce-api/select-api/inventory-items"
        params={{ mode, atSiteId: siteId, supplierId }}
      />
    );
  }
  if (props.mode === InventoryItemPickerModeValues.AT_SITE) {
    const { mode, siteId, notOnPurchaseId, stockAtSiteId, fieldKeys, ...rest } = props;
    return (
      <Select<
        SiteInventoryItemFields,
        SelectorKeys<TKeys, typeof SITE_KEYS>,
        InventoryItemSelectSource,
        TClearable,
        InventoryItemSelectSort
      >
        label="Inventory Item"
        placeholder="Select inventory item"
        searchable
        header={header}
        context={siteFilters}
        {...selectorProps(siteDefaults(!!notOnPurchaseId), fieldKeys)}
        {...rest}
        optionsEndpoint={siteId ? 'commerce-api/select-api/inventory-items' : undefined}
        params={siteId ? { mode, atSiteId: siteId, ...(notOnPurchaseId ? { notOnPurchaseId } : {}) } : undefined}
      />
    );
  }
  if (props.mode === InventoryItemPickerModeValues.QUOTATION) {
    const { mode, quotationId, stockAtSiteId, fieldKeys, ...rest } = props;
    return (
      <Select<
        InventoryItemUnitFields,
        SelectorKeys<TKeys, typeof UNIT_KEYS>,
        InventoryItemSelectSource,
        TClearable,
        InventoryItemSelectSort
      >
        label="Inventory Item"
        placeholder="Select inventory item"
        searchable
        {...selectorProps(PLAIN_DEFAULTS, fieldKeys)}
        {...rest}
        optionsEndpoint="commerce-api/select-api/inventory-items"
        params={{ mode, quotationId }}
      />
    );
  }
  if (props.stockAtSiteId !== undefined) {
    const { mode, newForSupplierId, notAtSiteId, atSiteId, notOnOrderId, types, stockAtSiteId, fieldKeys, ...rest } =
      props;
    return (
      <Select<
        InventoryItemFreeStockFields,
        SelectorKeys<TKeys, typeof FREE_STOCK_KEYS>,
        InventoryItemSelectSource,
        TClearable,
        InventoryItemSelectSort
      >
        label="Inventory Item"
        placeholder="Select inventory item"
        searchable
        {...selectorProps(FREE_STOCK_DEFAULTS, fieldKeys)}
        {...rest}
        optionsEndpoint="commerce-api/select-api/inventory-items"
        params={{ ...plainParams({ newForSupplierId, notAtSiteId, atSiteId, notOnOrderId, types }), stockAtSiteId }}
      />
    );
  }
  const { mode, newForSupplierId, notAtSiteId, atSiteId, notOnOrderId, types, stockAtSiteId, fieldKeys, ...rest } =
    props;
  return (
    <Select<
      InventoryItemUnitFields,
      SelectorKeys<TKeys, typeof UNIT_KEYS>,
      InventoryItemSelectSource,
      TClearable,
      InventoryItemSelectSort
    >
      label="Inventory Item"
      placeholder="Select inventory item"
      searchable
      {...selectorProps(PLAIN_DEFAULTS, fieldKeys)}
      {...rest}
      optionsEndpoint="commerce-api/select-api/inventory-items"
      params={plainParams({ newForSupplierId, notAtSiteId, atSiteId, notOnOrderId, types })}
    />
  );
}
