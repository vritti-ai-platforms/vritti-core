import { useQueryClient } from '@tanstack/react-query';
import { useFeaturePaths } from '@vritti/platform-ui';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  DataTable,
  getSelectionColumn,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { filter } from '@vritti/quantum-ui/filter';
import { useDataDialog, useFormatters } from '@vritti/quantum-ui/hooks';
import { uniq } from '@vritti/quantum-ui/lodash';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { buildSlug } from '@vritti/quantum-ui/slug';
import { Typography } from '@vritti/quantum-ui/Typography';
import { Eye, FilePlus2, ListChecks, Send, Truck, UsersRound } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { DocumentBadge } from '@/components/DocumentBadge';
import { SiteStockCell } from '@/components/inventory-items/SiteStockCell';
import { usePurchaseTypes } from '@/hooks/organization/purchase-types';
import {
  type PurchaseItemBucket,
  PurchaseItemBucketValues,
  type PurchaseItemListRow,
  PurchaseTypeValues,
  purchaseItemBucketConfig,
} from '@/schemas/purchases';
import { CategoryFilter } from '@/selectors/category';
import { PurchasingGroupFilter } from '@/selectors/purchasing-group';
import { SiteFilter } from '@/selectors/site';
import { newDirectReceiptPath, purchasePath, purchasesPath } from '@/utils/featurePaths';
import type { ProcessingPurchasesBinding } from '../bindings';
import { allocationState } from '../purchaseState';
import { OrderListedItemsDialog, ReleaseListedItemsDialog } from './ListedItemsActionDialog';
import { ineligibleTip, isDirectlyReceivable, isOrderable, isReleasable } from './purchaseItemListRows';
import { SetItemSitePurchasingGroupForm } from './SetItemSitePurchasingGroupForm';

interface PurchaseItemListViewProps {
  binding: ProcessingPurchasesBinding;
}

// The stages the list narrows to; quotations are a purchase's own matter, so it has no "needs quotations" stage
const BUCKET_OPTIONS = (Object.keys(purchaseItemBucketConfig) as PurchaseItemBucket[])
  .filter((bucket) => bucket !== PurchaseItemBucketValues.NEEDS_QUOTATIONS)
  .map((bucket) => ({ value: bucket, label: purchaseItemBucketConfig[bucket].label }));

// The rows a release or an order is for, and how to clear their selection once it is done
interface PickedRows {
  rows: PurchaseItemListRow[];
  clear: () => void;
}

// Closes a dialog once its rows are released or ordered, clearing their selection
function done(close: () => void, picked: PickedRows) {
  return () => {
    picked.clear();
    close();
  };
}

// `…/purchases/items` — the items on every Open purchase in one list, one row per allocation (an item not allocated yet
// as its own row), narrowed to a stage, supplier and category: picked rows are released, put on their suppliers' draft
// purchase orders, or received directly from one supplier
export const PurchaseItemListView: React.FC<PurchaseItemListViewProps> = ({ binding }) => {
  const { permissions, SupplierFilter } = binding;
  const { purchasingGroup } = binding.processing.itemList;
  const fmt = useFormatters();
  const { typeOf } = usePurchaseTypes();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const featurePaths = useFeaturePaths();
  // each opens for the rows picked then, and clears their selection once it is done
  const releaseDialog = useDataDialog<PickedRows>();
  const orderDialog = useDataDialog<PickedRows>();
  const itemListTableQuery = binding.processing.itemList.useTable();

  const columns = useMemo<ColumnDef<PurchaseItemListRow>[]>(
    () => [
      getSelectionColumn<PurchaseItemListRow>(),
      {
        accessorKey: 'inventoryItemName',
        header: 'Item',
        enableSorting: true,
        size: 240,
        cell: ({ row }) => (
          <div className="flex flex-col items-center gap-0.5">
            <span>{row.original.inventoryItemName}</span>
            <StringCell value={row.original.inventoryItemCode} mono className="text-xs text-muted-foreground" />
            <Typography variant="caption" intent="muted">
              {row.original.categoryName}
            </Typography>
          </div>
        ),
      },
      {
        accessorKey: 'neededBy',
        header: 'Purchase',
        enableSorting: true,
        size: 190,
        meta: { label: 'Purchase' },
        cell: ({ row }) => (
          <div className="flex flex-col items-center gap-1">
            <DocumentBadge
              path={purchasePath(featurePaths, {
                id: row.original.purchaseId,
                purchaseNumber: row.original.purchaseNumber,
              })}
              label={row.original.purchaseNumber}
            />
            {binding.spansSites && (
              <Typography variant="caption" intent="muted">
                {row.original.siteName}
              </Typography>
            )}
            {row.original.neededBy && (
              <Typography variant="caption" intent="muted">
                {`Needed by ${fmt.date(row.original.neededBy).primary}`}
              </Typography>
            )}
          </div>
        ),
      },
      {
        id: 'supplier',
        header: 'Supplier',
        enableSorting: false,
        size: 200,
        meta: { label: 'Supplier' },
        cell: ({ row }) =>
          row.original.supplierName ? (
            <div className="flex flex-col items-center gap-0.5">
              <span>{row.original.supplierName}</span>
              {row.original.purchaseType && (
                <Typography variant="caption" intent="muted">
                  {typeOf(row.original.purchaseType)?.label}
                </Typography>
              )}
              {row.original.orderDate && (
                <Typography variant="caption" intent="muted">
                  {`Order date ${fmt.date(row.original.orderDate).primary}`}
                </Typography>
              )}
            </div>
          ) : (
            <StringCell value={null} />
          ),
      },
      {
        id: 'state',
        header: 'State',
        enableSorting: false,
        size: 170,
        meta: { label: 'State' },
        cell: ({ row }) => {
          const { label, variant } = allocationState(
            row.original,
            row.original.purchaseType === PurchaseTypeValues.STOCK_TRANSFER,
          );
          return <Badge variant={variant}>{label}</Badge>;
        },
      },
      {
        id: 'quantity',
        header: 'Quantity',
        enableSorting: false,
        size: 200,
        meta: { label: 'Quantity' },
        cell: ({ row }) => {
          const { display, allocationId } = row.original;
          const parts = [
            [display.openToOrderPrimaryQty, row.original.openToOrderPrimaryQty, 'to order'],
            [display.onDraftPrimaryQty, row.original.onDraftPrimaryQty, 'on draft'],
            [display.orderedPrimaryQty, row.original.orderedPrimaryQty, 'ordered'],
            [display.inTransitPrimaryQty, row.original.inTransitPrimaryQty, 'in transit'],
            [display.receivedPrimaryQty, row.original.receivedPrimaryQty, 'received'],
            [display.invoicedPrimaryQty, row.original.invoicedPrimaryQty, 'invoiced'],
          ] as const;
          return (
            <div className="flex flex-col items-center gap-0.5">
              <span className="font-mono">
                {fmt.quantity(allocationId ? display.allocatedPrimaryQty : display.itemPrimaryQty).primary}
              </span>
              <Typography variant="caption" intent="muted">
                {parts
                  .filter(([, qty]) => qty > 0)
                  .map(([quantity, , label]) => `${fmt.quantity(quantity).primary} ${label}`)
                  .join(' · ')}
              </Typography>
            </div>
          );
        },
      },
      {
        id: 'stock',
        header: 'Stock at Site',
        size: 380,
        meta: { grow: true, label: 'Stock at Site' },
        enableSorting: false,
        cell: ({ row }) => <SiteStockCell stock={row.original.stock} uomSymbol={row.original.uomSymbol} />,
      },
      {
        id: 'actions',
        header: '',
        enableSorting: false,
        enableHiding: false,
        cell: ({ row }) => (
          <RowActions
            actions={[
              {
                id: 'view',
                icon: Eye,
                label: 'View',
                permission: permissions.view,
                onClick: () => {
                  const itemPath = purchasePath(
                    featurePaths,
                    { id: row.original.purchaseId, purchaseNumber: row.original.purchaseNumber },
                    `items/${buildSlug(row.original.inventoryItemName, row.original.purchaseItemId)}`,
                  );
                  if (itemPath) navigate(itemPath);
                },
              },
              ...(purchasingGroup
                ? [
                    {
                      id: 'purchasing-group',
                      icon: UsersRound,
                      label: 'Change Purchasing Group',
                      permission: purchasingGroup.permission,
                      dialog: {
                        title: 'Change Purchasing Group',
                        description: `The buying desk responsible for ${row.original.inventoryItemName} at ${row.original.siteName}.`,
                        content: (close: () => void) => (
                          <SetItemSitePurchasingGroupForm
                            useSet={purchasingGroup.useSet}
                            inventoryItemId={row.original.inventoryItemId}
                            siteId={row.original.siteId}
                            onSuccess={close}
                            onCancel={close}
                          />
                        ),
                      },
                    },
                  ]
                : []),
            ]}
          />
        ),
      },
    ],
    [binding.spansSites, fmt, navigate, permissions.view, purchasingGroup, typeOf, featurePaths],
  );

  const itemListTable = useDataTable({
    columns,
    slug: binding.processing.itemList.tableSlug,
    label: 'row',
    query: itemListTableQuery,
    enableRowSelection: true,
    enableSorting: true,
    enableMultiSort: false,
    defaultContext: [filter('bucket').equals(PurchaseItemBucketValues.READY)],
    onStatePush: () => queryClient.invalidateQueries({ queryKey: binding.processing.itemList.tableKey }),
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Purchase Items"
        description="What every Open purchase still needs, one row per supplier allocation — release items, put them on draft purchase orders or receive them directly"
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const listPath = purchasesPath(featurePaths);
              if (listPath) navigate(listPath);
            }}
          >
            Purchases
          </Button>
        }
      />
      <DataTable
        table={itemListTable}
        permission={permissions.view}
        contextBar={
          <>
            {binding.spansSites && (
              <SiteFilter key="siteId" name="siteId" label="Site" placeholder="All sites" mode="context" />
            )}
            <SelectFilter key="bucket" name="bucket" label="Stage" options={BUCKET_OPTIONS} mode="context" />
            <SupplierFilter key="supplierId" placeholder="All" mode="context" />
            <CategoryFilter key="categoryId" placeholder="All" multiple mode="context" />
            <PurchasingGroupFilter key="purchasingGroupId" label="Group" placeholder="All" multiple mode="context" />
          </>
        }
        searchConfig={{
          columns: [
            { id: 'inventoryItemName', label: 'Item' },
            { id: 'inventoryItemCode', label: 'Code' },
            { id: 'purchaseNumber', label: 'Purchase' },
          ],
          searchAll: true,
        }}
        selectActions={(_rows, selection) => {
          const otherGroupTip = ineligibleTip(
            selection.rows,
            (row) => row.isCallersGroup,
            'are bought by another purchasing group',
          );
          const releaseTip =
            otherGroupTip ??
            ineligibleTip(selection.rows, isReleasable, 'are not allocated in full or are released already');
          const orderTip =
            otherGroupTip ??
            ineligibleTip(selection.rows, isOrderable, 'have nothing ready to order or are received directly');
          const suppliers = uniq(selection.rows.map((row) => row.supplierId));
          const sites = uniq(selection.rows.map((row) => row.siteId));
          const receiptTip =
            ineligibleTip(selection.rows, isDirectlyReceivable, 'have nothing ready to receive directly') ??
            (suppliers.length > 1 || sites.length > 1
              ? 'A direct receipt is from one supplier at one site; pick rows of one of them.'
              : undefined);
          return (
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                permission={binding.processing.permissions.receive}
                startAdornment={<Truck className="size-4" />}
                disabled={receiptTip !== undefined}
                disabledTip={receiptTip}
                onClick={() => {
                  const receiptPath = newDirectReceiptPath(featurePaths, {
                    supplierId: suppliers[0] ?? undefined,
                    siteId: binding.spansSites ? sites[0] : undefined,
                  });
                  if (receiptPath) navigate(receiptPath);
                }}
              >
                Direct Receipt
              </Button>
              <Button
                size="sm"
                variant="outline"
                permission={permissions.edit}
                startAdornment={<FilePlus2 className="size-4" />}
                disabled={orderTip !== undefined}
                disabledTip={orderTip}
                onClick={() => orderDialog.open({ rows: selection.rows, clear: selection.clear })}
              >
                Add to Draft PO
              </Button>
              <Button
                size="sm"
                permission={permissions.edit}
                startAdornment={<Send className="size-4" />}
                disabled={releaseTip !== undefined}
                disabledTip={releaseTip}
                onClick={() => releaseDialog.open({ rows: selection.rows, clear: selection.clear })}
              >
                Release
              </Button>
            </div>
          );
        }}
        emptyStateConfig={{
          icon: ListChecks,
          title: 'No purchase items',
          description: 'Nothing on an Open purchase is at this stage.',
        }}
      />
      <Dialog
        handle={releaseDialog}
        className="max-w-2xl"
        icon={Send}
        title="Release Items"
        description="The picked items are released for ordering."
        render={(close, picked) => (
          <ReleaseListedItemsDialog
            binding={binding}
            rows={picked.rows}
            onSuccess={done(close, picked)}
            onCancel={close}
          />
        )}
      />
      <Dialog
        handle={orderDialog}
        className="max-w-2xl"
        icon={FilePlus2}
        title="Add to Draft PO"
        description="The picked allocations join their suppliers' draft purchase orders."
        render={(close, picked) => (
          <OrderListedItemsDialog
            binding={binding}
            rows={picked.rows}
            onSuccess={done(close, picked)}
            onCancel={close}
          />
        )}
      />
    </div>
  );
};
