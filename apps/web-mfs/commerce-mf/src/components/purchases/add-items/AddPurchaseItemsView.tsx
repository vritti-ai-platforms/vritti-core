import { useQueryClient } from '@tanstack/react-query';
import { useFeaturePaths } from '@vritti/platform-ui';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, DataTable, getSelectionColumn, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { useSlugParams } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import type { AxiosError } from 'axios';
import { ListPlus, PackageSearch } from 'lucide-react';
import type React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CandidateQuantitiesProvider,
  quantityIssue,
  quantityOf,
  useCandidateQuantities,
  useCandidateQuantitiesStore,
} from '@/providers/purchases/CandidateQuantitiesProvider';
import { inventoryItemTypeOptions, purchasableStatusFilterOptions } from '@/schemas/inventory-items';
import type { PurchaseItemCandidateRow } from '@/schemas/purchases';
import { SiteItemStatusValues } from '@/schemas/site-items';
import { CategoryFilter } from '@/selectors/category';
import { SiteFilter } from '@/selectors/site';
import { purchasePath } from '@/utils/featurePaths';
import type { PurchasesBinding } from '../bindings';
import { CandidateQuantityCell, type CandidateRowRef } from './CandidateQuantityCell';
import { CandidateStockCell } from './CandidateStockCell';
import { UpToMaxCaption } from './UpToMaxCaption';

interface AddPurchaseItemsViewProps {
  binding: PurchasesBinding;
}

type FieldError = { field: string; message: string };

const ITEM_FIELD_PREFIX = 'items.';

// The item's name and SKU, flagged where the site has blocked buying it
const CandidateItemCell: React.FC<{ row: PurchaseItemCandidateRow }> = ({ row }) => (
  <div className="flex flex-col items-center gap-1">
    <span>{row.name}</span>
    <StringCell value={row.sku} mono className="text-xs text-muted-foreground" />
    {row.siteItemStatus === SiteItemStatusValues.BLOCKED && (
      <Badge variant="destructive" title={row.blockedReason ?? undefined}>
        Purchasing blocked
      </Badge>
    )}
  </div>
);

// The quantity to add, with how much reaches the item's maximum — or how far past it the quantity goes — underneath
const QuantityCell: React.FC<{ row: CandidateRowRef }> = ({ row }) => (
  <div className="flex flex-col items-center gap-1">
    <CandidateQuantityCell row={row} />
    <UpToMaxCaption row={row} />
  </div>
);

// One definition for every render: the cells read their quantities from the page's store, so nothing here changes
const COLUMNS: ColumnDef<PurchaseItemCandidateRow>[] = [
  getSelectionColumn<PurchaseItemCandidateRow>(),
  {
    accessorKey: 'name',
    header: 'Item',
    enableSorting: true,
    size: 240,
    cell: ({ row }) => <CandidateItemCell row={row.original} />,
  },
  { accessorKey: 'categoryName', header: 'Category', enableSorting: false, size: 130 },
  {
    id: 'stock',
    header: 'Stock',
    size: 420,
    meta: { grow: true, label: 'Stock' },
    enableSorting: false,
    cell: ({ row }) => <CandidateStockCell row={row} />,
  },
  {
    id: 'quantity',
    header: 'Quantity',
    size: 240,
    meta: { label: 'Quantity' },
    enableSorting: false,
    cell: ({ row }) => <QuantityCell row={row} />,
  },
];

// The server's reason for each row it refused, keyed by item, from a refused bulk add's field errors
function refusedRows(error: AxiosError): Map<string, string> {
  const errors = (error.response?.data as { errors?: FieldError[] } | undefined)?.errors ?? [];
  return new Map(
    errors.flatMap(({ field, message }) =>
      field.startsWith(ITEM_FIELD_PREFIX) ? [[field.slice(ITEM_FIELD_PREFIX.length), message] as const] : [],
    ),
  );
}

interface AddSelectedItemsButtonProps {
  binding: PurchasesBinding;
  selected: PurchaseItemCandidateRow[];
  isPending: boolean;
  onAdd: () => void;
}

// Adds the selected items; besides the edited cell, the only part of the page that re-renders on every typed quantity,
// to say whether each selected item has one it can be added with
const AddSelectedItemsButton: React.FC<AddSelectedItemsButtonProps> = ({ binding, selected, isPending, onAdd }) => {
  const entered = useCandidateQuantities((state) => state.entered);
  const needQuantity = selected.filter((row) => quantityIssue(row, quantityOf({ entered }, row))).length;
  const addTip =
    selected.length === 0
      ? 'Select the items to add'
      : needQuantity > 0
        ? `${pluralize('selected item', needQuantity, true)} need a valid quantity — fix it or untick the row`
        : '';
  return (
    <Button
      size="sm"
      permission={binding.itemPermissions.add}
      startAdornment={<ListPlus className="size-4" />}
      isLoading={isPending}
      disabled={addTip !== ''}
      disabledTip={addTip}
      onClick={onAdd}
    >
      {addTip === '' ? `Add ${pluralize('Item', selected.length, true)}` : 'Add Items'}
    </Button>
  );
};

// The page under its quantities provider: the candidates table, its filters and the Add button
const AddPurchaseItemsContent: React.FC<AddPurchaseItemsViewProps> = ({ binding }) => {
  const navigate = useNavigate();
  const featurePaths = useFeaturePaths();
  const queryClient = useQueryClient();
  const purchaseSlug = useSlugParams('purchaseSlug');
  const { data: purchase } = binding.usePurchase(purchaseSlug.id);
  const query = binding.addItems.useTable(purchase.id);
  const bulkAddMutation = binding.useBulkAddItems();
  const quantities = useCandidateQuantitiesStore();

  const candidatesTable = useDataTable({
    columns: COLUMNS,
    slug: binding.addItems.tableSlug,
    label: 'item',
    query,
    enableRowSelection: (row) => row.original.siteItemStatus === SiteItemStatusValues.ACTIVE,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: binding.addItems.tableKey(purchase.id) }),
  });
  const { selection } = candidatesTable;
  // A purchasing organization picks the site in the table context: the one whose items and stock levels the table
  // lists, and where each item added is needed; a site's own purchase lists the site's items
  const siteId = binding.spansSites ? candidatesTable.contextValue('site') : undefined;
  const itemsPath = purchasePath(featurePaths, purchase, 'items');

  // Sends every selected item (from whichever page it was picked on) with its quantity — the button is enabled only
  // when each has one it can be added with
  function handleAdd() {
    const items = selection.rows.flatMap((row) => {
      const primaryQty = quantityOf(quantities.getState(), row);
      return primaryQty === null ? [] : [{ inventoryItemId: row.id, primaryQty }];
    });
    if (binding.spansSites && !siteId) return;
    bulkAddMutation.mutate(
      { id: purchase.id, ...(binding.spansSites ? { siteId } : {}), items },
      {
        onSuccess: () => {
          selection.clear();
          quantities.getState().reset();
        },
        onError: (error: AxiosError) => quantities.getState().refuse(refusedRows(error)),
      },
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Add Items"
        description={
          binding.spansSites
            ? `${purchase.purchaseNumber} — pick a site, then the items it carries that the purchase doesn't hold for it yet, with their quantities`
            : `${purchase.purchaseNumber} — the items the site carries that the purchase doesn't hold yet, with their quantities`
        }
        actions={
          <Button variant="outline" size="sm" onClick={() => itemsPath && navigate(itemsPath)}>
            Cancel
          </Button>
        }
      />
      <DataTable
        table={candidatesTable}
        permission={binding.itemPermissions.add}
        contextBar={
          <>
            {binding.spansSites && (
              <SiteFilter key="site" name="site" label="Site" mode="context" clearable={false} selectFirst />
            )}
            <SelectFilter
              key="stockStatus"
              name="stockStatus"
              label="Status"
              placeholder="All"
              multiple
              options={purchasableStatusFilterOptions}
              mode="context"
            />
            <CategoryFilter key="categoryId" placeholder="All" multiple mode="context" />
          </>
        }
        filters={[<SelectFilter key="type" name="type" label="Type" multiple options={inventoryItemTypeOptions} />]}
        searchConfig={{
          columns: [
            { id: 'name', label: 'Name' },
            { id: 'sku', label: 'SKU' },
          ],
          searchAll: true,
        }}
        toolbarActions={{
          actions: (
            <AddSelectedItemsButton
              binding={binding}
              selected={selection.rows}
              isPending={bulkAddMutation.isPending}
              onAdd={handleAdd}
            />
          ),
        }}
        emptyStateConfig={{
          icon: PackageSearch,
          title: binding.spansSites && !siteId ? 'No sites' : 'Nothing to add',
          description:
            binding.spansSites && !siteId
              ? 'Add a site to this purchasing organization to buy items for it.'
              : 'Every item this site carries at these stock levels is already on the purchase for it.',
        }}
      />
    </div>
  );
};

// `…/purchases/<number~id>/items/add` — the items the purchase's site carries that the purchase does not hold yet, picked
// by stock level and category, each starting at its suggested quantity up to the maximum, added in one go
export const AddPurchaseItemsView: React.FC<AddPurchaseItemsViewProps> = ({ binding }) => (
  <CandidateQuantitiesProvider>
    <AddPurchaseItemsContent binding={binding} />
  </CandidateQuantitiesProvider>
);
