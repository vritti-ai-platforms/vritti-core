import { useQueryClient } from '@tanstack/react-query';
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
import { useDialog, useFormatters } from '@vritti/quantum-ui/hooks';
import { uniq } from '@vritti/quantum-ui/lodash';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { buildSlug } from '@vritti/quantum-ui/slug';
import { Typography } from '@vritti/quantum-ui/Typography';
import { Eye, FilePlus2, ListChecks, Send, Truck, UsersRound } from 'lucide-react';
import type React from 'react';
import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { SiteStockCell } from '@/components/inventory-items/SiteStockCell';
import { usePurchaseTypes } from '@/hooks/organization/purchase-types';
import {
  type PurchaseItemBucket,
  PurchaseItemBucketValues,
  type PurchaseItemListRow,
  purchaseItemBucketConfig,
} from '@/schemas/purchases';
import { CategoryFilter } from '@/selectors/category';
import { PurchasingGroupFilter } from '@/selectors/purchasing-group';
import { SiteFilter } from '@/selectors/site';
import { workspaceBase } from '@/utils/workspace';
import type { PurchasesBinding } from '../bindings';
import { newDirectReceiptPath, purchasePath, purchasesPath } from '../documentPaths';
import { allocationState } from '../purchaseState';
import { OrderListedItemsDialog, ReleaseListedItemsDialog } from './ListedItemsActionDialog';
import { ineligibleTip, isDirectlyReceivable, isOrderable, isReleasable } from './purchaseItemListRows';
import { SetItemSitePurchasingGroupForm } from './SetItemSitePurchasingGroupForm';

interface PurchaseItemListViewProps {
  binding: PurchasesBinding;
}

const ALL_MATCHING_TIP = "Every matching row can't be acted on at once — tick the rows instead.";

// The stages the list narrows to; quotations are a purchase's own matter, so it has no "needs quotations" stage
const BUCKET_OPTIONS = (Object.keys(purchaseItemBucketConfig) as PurchaseItemBucket[])
  .filter((bucket) => bucket !== PurchaseItemBucketValues.NEEDS_QUOTATIONS)
  .map((bucket) => ({ value: bucket, label: purchaseItemBucketConfig[bucket].label }));

type ListedAction = 'release' | 'order';

// `…/purchases/items` — the items on every Open purchase in one list, one row per allocation (an item not allocated yet
// as its own row), narrowed to a stage, supplier and category: picked rows are released, put on their suppliers' draft
// purchase orders, or received directly from one supplier
export const PurchaseItemListView: React.FC<PurchaseItemListViewProps> = ({ binding }) => {
  const { permissions, SupplierFilter } = binding;
  const { purchasingGroup } = binding.itemList;
  const fmt = useFormatters();
  const { typeOf } = usePurchaseTypes();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const queryClient = useQueryClient();
  const workspace = workspaceBase(pathname);
  const actionDialog = useDialog();
  const [acting, setActing] = useState<{ action: ListedAction; rows: PurchaseItemListRow[]; clear: () => void }>();
  const itemListTableQuery = binding.itemList.useTable();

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
            <Badge variant="outline" asChild>
              <Link
                to={purchasePath(workspace, {
                  id: row.original.purchaseId,
                  purchaseNumber: row.original.purchaseNumber,
                })}
              >
                {row.original.purchaseNumber}
              </Link>
            </Badge>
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
          const { label, variant } = allocationState(row.original);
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
                onClick: () =>
                  navigate(
                    `${purchasePath(workspace, { id: row.original.purchaseId, purchaseNumber: row.original.purchaseNumber })}/items/${buildSlug(row.original.inventoryItemName, row.original.purchaseItemId)}`,
                  ),
              },
              ...(purchasingGroup
                ? [
                    {
                      id: 'purchasing-group',
                      icon: UsersRound,
                      label: 'Set Purchasing Group',
                      permission: purchasingGroup.permission,
                      dialog: {
                        title: 'Set Purchasing Group',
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
    [binding.spansSites, fmt, navigate, permissions.view, purchasingGroup, typeOf, workspace],
  );

  const itemListTable = useDataTable({
    columns,
    slug: binding.itemList.tableSlug,
    label: 'row',
    query: itemListTableQuery,
    enableRowSelection: true,
    enableSorting: true,
    enableMultiSort: false,
    defaultContext: [filter('bucket').equals(PurchaseItemBucketValues.READY)],
    onStatePush: () => queryClient.invalidateQueries({ queryKey: binding.itemList.tableKey }),
  });

  // Opens a release or an order of the picked rows
  function act(action: ListedAction, rows: PurchaseItemListRow[], clear: () => void) {
    setActing({ action, rows, clear });
    actionDialog.open();
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Purchase Items"
        description="What every Open purchase still needs, one row per supplier allocation — release items, put them on draft purchase orders or receive them directly"
        actions={
          <Button variant="outline" size="sm" onClick={() => navigate(purchasesPath(workspace))}>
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
                permission={permissions.receive}
                startAdornment={<Truck className="size-4" />}
                disabled={selection.allMatching || receiptTip !== undefined}
                disabledTip={selection.allMatching ? ALL_MATCHING_TIP : receiptTip}
                onClick={() =>
                  navigate(
                    newDirectReceiptPath(workspace, {
                      supplierId: suppliers[0] ?? undefined,
                      siteId: binding.spansSites ? sites[0] : undefined,
                    }),
                  )
                }
              >
                Direct Receipt
              </Button>
              <Button
                size="sm"
                variant="outline"
                permission={permissions.edit}
                startAdornment={<FilePlus2 className="size-4" />}
                disabled={selection.allMatching || orderTip !== undefined}
                disabledTip={selection.allMatching ? ALL_MATCHING_TIP : orderTip}
                onClick={() => act('order', selection.rows, selection.clear)}
              >
                Add to Draft PO
              </Button>
              <Button
                size="sm"
                permission={permissions.edit}
                startAdornment={<Send className="size-4" />}
                disabled={selection.allMatching || releaseTip !== undefined}
                disabledTip={selection.allMatching ? ALL_MATCHING_TIP : releaseTip}
                onClick={() => act('release', selection.rows, selection.clear)}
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
        handle={actionDialog}
        className="max-w-2xl"
        icon={acting?.action === 'order' ? FilePlus2 : Send}
        title={acting?.action === 'order' ? 'Add to Draft PO' : 'Release Items'}
        description={
          acting?.action === 'order'
            ? "The picked allocations join their suppliers' draft purchase orders."
            : 'The picked items are released for ordering.'
        }
        content={(close) => {
          if (!acting) return null;
          const done = () => {
            acting.clear();
            close();
          };
          return acting.action === 'order' ? (
            <OrderListedItemsDialog binding={binding} rows={acting.rows} onSuccess={done} onCancel={close} />
          ) : (
            <ReleaseListedItemsDialog binding={binding} rows={acting.rows} onSuccess={done} onCancel={close} />
          );
        }}
      />
    </div>
  );
};
