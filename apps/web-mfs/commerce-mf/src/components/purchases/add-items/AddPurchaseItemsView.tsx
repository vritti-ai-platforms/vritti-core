import { useQueryClient } from '@tanstack/react-query';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, DataTable, getSelectionColumn, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { filter } from '@vritti/quantum-ui/filter';
import { useFormatters, useSlugParams } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { Typography } from '@vritti/quantum-ui/Typography';
import type { AxiosError } from 'axios';
import { ListPlus, PackageSearch } from 'lucide-react';
import type React from 'react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { SiteStockCell } from '@/components/inventory-items/SiteStockCell';
import { purchasableStatusFilterOptions, StockStatusFilterValues } from '@/schemas/inventory-items';
import type { PurchaseItemCandidateRow } from '@/schemas/purchases';
import { SiteItemStatusValues } from '@/schemas/site-items';
import { CategoryFilter } from '@/selectors/category';
import { workspaceBase } from '@/utils/workspace';
import type { PurchasesBinding } from '../bindings';
import { purchasePath } from '../documentPaths';
import { type CandidateQuantities, CandidateQuantitiesContext, CandidateQuantityCell } from './CandidateQuantityCell';

interface AddPurchaseItemsViewProps {
  binding: PurchasesBinding;
}

type FieldError = { field: string; message: string };

// Why a picked item's quantity cannot be added as it stands, or null when it can
function quantityIssue(row: PurchaseItemCandidateRow, primaryQty: number | null): string | null {
  if (primaryQty === null) return 'Quantity needed';
  if (!row.uomAllowDecimal && !Number.isInteger(primaryQty)) return 'Whole units only';
  return null;
}

// `…/purchases/<number~id>/items/add` — the items the purchase's site carries that the purchase does not hold yet, picked
// by stock level and category, each starting at its suggested quantity up to the maximum, added in one go
export const AddPurchaseItemsView: React.FC<AddPurchaseItemsViewProps> = ({ binding }) => {
  const fmt = useFormatters();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const queryClient = useQueryClient();
  const purchaseSlug = useSlugParams('purchaseSlug');
  const { data: purchase } = binding.usePurchase(purchaseSlug.id);
  const query = binding.usePurchaseItemCandidatesTable(purchase.id);
  const bulkAddMutation = binding.useBulkAddItems();
  // Quantities the buyer entered, in each item's primary unit; null where they cleared one
  const [entered, setEntered] = useState<ReadonlyMap<string, number | null>>(() => new Map());
  const [rowErrors, setRowErrors] = useState<Readonly<Record<string, string>>>({});
  // Every row seen on any page, so a selection kept across pages can still be checked
  const seen = useRef(new Map<string, PurchaseItemCandidateRow>());
  for (const row of query.data?.result ?? []) seen.current.set(row.id, row);

  const itemsPath = `${purchasePath(workspaceBase(pathname), purchase)}/items`;
  // A row's quantity: the one entered (null where cleared), else its suggested quantity
  const quantityOf = useCallback(
    (row: PurchaseItemCandidateRow) => (entered.has(row.id) ? (entered.get(row.id) ?? null) : row.fillPrimaryQty),
    [entered],
  );

  const columns = useMemo<ColumnDef<PurchaseItemCandidateRow>[]>(
    () => [
      getSelectionColumn<PurchaseItemCandidateRow>(),
      {
        accessorKey: 'name',
        header: 'Item',
        enableSorting: true,
        size: 240,
        cell: ({ row }) => (
          <div className="flex flex-col items-center gap-1">
            <span>{row.original.name}</span>
            <StringCell value={row.original.sku} mono className="text-xs text-muted-foreground" />
            {row.original.siteItemStatus === SiteItemStatusValues.BLOCKED && (
              <Badge variant="destructive" title={row.original.blockedReason ?? undefined}>
                Purchasing blocked
              </Badge>
            )}
          </div>
        ),
      },
      { accessorKey: 'categoryName', header: 'Category', enableSorting: false, size: 130 },
      {
        id: 'stock',
        header: 'Stock',
        size: 420,
        meta: { grow: true, label: 'Stock' },
        enableSorting: false,
        cell: ({ row }) => <SiteStockCell stock={row.original} uomSymbol={row.original.uomSymbol} />,
      },
      {
        id: 'upToMax',
        header: 'Up to Max',
        size: 170,
        meta: { label: 'Up to Max' },
        enableSorting: false,
        cell: ({ row }) => {
          const { upToMaxPrimaryQty, onOrderPrimaryQty, onPoPrimaryQty, requestedPrimaryQty, uomSymbol } = row.original;
          return (
            <div className="flex flex-col items-center gap-0.5">
              <span className="font-mono">
                {upToMaxPrimaryQty === null ? '—' : `${fmt.number(upToMaxPrimaryQty).primary} ${uomSymbol}`}
              </span>
              {onOrderPrimaryQty > 0 && (
                <Typography variant="caption">
                  {`On order ${fmt.number(onOrderPrimaryQty).primary}: ${fmt.number(onPoPrimaryQty).primary} on POs · ${fmt.number(requestedPrimaryQty).primary} requested`}
                </Typography>
              )}
            </div>
          );
        },
      },
      {
        id: 'quantity',
        header: 'Quantity',
        size: 240,
        meta: { label: 'Quantity' },
        enableSorting: false,
        cell: ({ row }) => <CandidateQuantityCell row={row} />,
      },
    ],
    [fmt],
  );

  const quantities = useMemo<CandidateQuantities>(
    () => ({
      quantityOf,
      issueOf: (row) => rowErrors[row.id] ?? quantityIssue(row, quantityOf(row)),
      enter: (inventoryItemId, primaryQty) => {
        setEntered((previous) => new Map(previous).set(inventoryItemId, primaryQty));
        setRowErrors(({ [inventoryItemId]: _cleared, ...rest }) => rest);
      },
    }),
    [quantityOf, rowErrors],
  );

  const candidatesTable = useDataTable({
    columns,
    slug: binding.itemCandidatesTableSlug,
    label: 'item',
    query,
    enableRowSelection: (row) => row.original.siteItemStatus === SiteItemStatusValues.ACTIVE,
    enableSorting: true,
    enableMultiSort: false,
    defaultContext: [filter('stockStatus').isAnyOf([StockStatusFilterValues.REORDER])],
    resetOnOpen: ['stockStatus'],
    onStatePush: () => queryClient.invalidateQueries({ queryKey: binding.itemCandidatesTableKey(purchase.id) }),
  });
  const { selection } = candidatesTable;

  // The selected rows, from whichever page they were picked on
  const selected = selection.ids.flatMap((id) => seen.current.get(id) ?? []);
  const needQuantity = selected.filter((row) => quantityIssue(row, quantityOf(row))).length;
  const addTip =
    selected.length === 0
      ? 'Select the items to add'
      : needQuantity > 0
        ? `${pluralize('selected item', needQuantity, true)} need a whole quantity — enter it or untick the row`
        : '';

  // Sends every selected item with its quantity — the button is enabled only when each has a whole one
  function handleAdd() {
    const items = selected.flatMap((row) => {
      const primaryQty = quantityOf(row);
      return primaryQty === null ? [] : [{ inventoryItemId: row.id, primaryQty }];
    });
    bulkAddMutation.mutate(
      { id: purchase.id, items },
      {
        onSuccess: () => {
          selection.clear();
          setEntered(new Map());
          setRowErrors({});
        },
        onError: (error: AxiosError) => {
          const errors = (error.response?.data as { errors?: FieldError[] } | undefined)?.errors ?? [];
          setRowErrors(
            Object.fromEntries(
              errors.flatMap(({ field, message }) =>
                field.startsWith('items.') ? [[field.slice('items.'.length), message]] : [],
              ),
            ),
          );
        },
      },
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Add Items"
        description={`${purchase.purchaseNumber} · ${purchase.siteName} — the items this site carries that the purchase doesn't have yet; select them and check their quantities`}
        actions={
          <Button variant="outline" size="sm" onClick={() => navigate(itemsPath)}>
            Cancel
          </Button>
        }
      />
      <CandidateQuantitiesContext.Provider value={quantities}>
        <DataTable
          table={candidatesTable}
          permission={binding.permissions.items.bulkAdd}
          contextBar={
            <>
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
          searchConfig={{
            columns: [
              { id: 'name', label: 'Name' },
              { id: 'sku', label: 'SKU' },
            ],
            searchAll: true,
          }}
          toolbarActions={{
            actions: (
              <Button
                size="sm"
                permission={binding.permissions.items.bulkAdd}
                startAdornment={<ListPlus className="size-4" />}
                isLoading={bulkAddMutation.isPending}
                disabled={addTip !== ''}
                disabledTip={addTip}
                onClick={handleAdd}
              >
                {addTip === '' ? `Add ${pluralize('Item', selected.length, true)}` : 'Add Items'}
              </Button>
            ),
          }}
          emptyStateConfig={{
            icon: PackageSearch,
            title: 'Nothing to add',
            description: 'Every item this site carries at these stock levels is already on the purchase.',
          }}
        />
      </CandidateQuantitiesContext.Provider>
    </div>
  );
};
