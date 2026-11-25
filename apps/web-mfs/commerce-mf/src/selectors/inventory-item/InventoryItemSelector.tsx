import { Select, SelectFilter, type SelectProps } from '@vritti/quantum-ui/Select';
import { forwardRef, useState } from 'react';
import { purchasableStatusFilterOptions, StockStatusFilterValues } from '@/schemas/inventory-items';
import { CategoryFilter } from '@/selectors/category';
import { InventoryItemStockOptionRow } from './InventoryItemStockOptionRow';

export type InventoryItemSelectorProps = SelectProps & {
  // Lists only the items this site carries, each with its stock and levels there, narrowed by category and status —
  // starting at the ones that need a purchase, and never at no status at all; the ones it has blocked buying come
  // disabled
  atSiteId?: string;
  // Lists only the items this site does not carry yet, the ones that can be added to it
  notAtSiteId?: string;
  // Lists only the items not on this purchase yet, the ones that can be added to it
  notOnPurchaseId?: string;
  // With atSiteId, marks the items this supplier has set up at the site and leaves out those the site buys only from
  // suppliers set up for them
  supplierId?: string;
};

const DEFAULT_FIELD_KEYS = { valueKey: 'id', labelKey: 'name', groupIdKey: 'categoryId' } as const;

// Pre-configured Select for inventory item selection with async search, grouped by category
export const InventoryItemSelector = forwardRef<HTMLButtonElement, InventoryItemSelectorProps>(
  ({ fieldKeys, atSiteId, notAtSiteId, notOnPurchaseId, supplierId, params, ...props }, ref) => {
    const [stockStatus, setStockStatus] = useState<string[]>([StockStatusFilterValues.NEEDS_ORDERING]);
    const [categoryIds, setCategoryIds] = useState<string[]>([]);
    return (
      <Select
        ref={ref}
        label="Inventory Item"
        placeholder="Select inventory item"
        searchable
        optionsEndpoint="commerce-api/select-api/inventory-items"
        {...(atSiteId
          ? {
              renderOption: (row) => <InventoryItemStockOptionRow {...row} onOtherPurchases={!!notOnPurchaseId} />,
              header: (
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
              ),
            }
          : {})}
        {...props}
        params={{
          ...params,
          ...(atSiteId ? { atSiteId } : {}),
          ...(notAtSiteId ? { notAtSiteId } : {}),
          ...(notOnPurchaseId ? { notOnPurchaseId } : {}),
          ...(atSiteId && supplierId ? { supplierId } : {}),
          ...(atSiteId && stockStatus.length > 0 ? { stockStatus: stockStatus.join(',') } : {}),
          ...(atSiteId && categoryIds.length > 0 ? { categoryIds: categoryIds.join(',') } : {}),
        }}
        fieldKeys={{ ...DEFAULT_FIELD_KEYS, ...fieldKeys }}
      />
    );
  },
);
InventoryItemSelector.displayName = 'InventoryItemSelector';
