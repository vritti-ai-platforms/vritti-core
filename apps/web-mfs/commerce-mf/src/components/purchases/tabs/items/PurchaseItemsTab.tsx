import { useQueryClient } from '@tanstack/react-query';
import { useFeaturePaths } from '@vritti/platform-ui';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  DataTable,
  DateCell,
  getSelectionColumn,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useConfirm, useDataDialog, useDialog } from '@vritti/quantum-ui/hooks';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { SegmentedProgressKey } from '@vritti/quantum-ui/SegmentedProgress';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { StatusSwitch } from '@vritti/quantum-ui/StatusSwitch';
import { buildSlug } from '@vritti/quantum-ui/slug';
import { Typography } from '@vritti/quantum-ui/Typography';
import { ValueFilter } from '@vritti/quantum-ui/ValueFilter';
import { CalendarDays, Eye, ListPlus, Pencil, Plus, Send, Star, Trash2, Undo2 } from 'lucide-react';
import type React from 'react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  PurchaseActionValues,
  type PurchaseDetail,
  PurchaseItemProblemCodeValues,
  type PurchaseItemTableRow,
  PurchaseStatusValues,
  purchaseStatusConfig,
} from '@/schemas/purchases';
import { CategoryFilter } from '@/selectors/category';
import { PurchasingGroupFilter } from '@/selectors/purchasing-group';
import { purchasePath } from '@/utils/featurePaths';
import type { PurchasesBinding } from '../../bindings';
import { AddAllocationDialog } from '../../forms/AddAllocationDialog';
import { AddPurchaseItemDialog } from '../../forms/AddPurchaseItemDialog';
import { EditPurchaseItemDialog } from '../../forms/EditPurchaseItemDialog';
import { allocationLockTip, PURCHASE_PROGRESS } from '../../purchaseState';
import { PurchaseItemProblems } from './PurchaseItemProblems';
import { PurchaseItemProgress } from './PurchaseItemProgress';
import { ReleaseItemsDialog } from './ReleaseItemsDialog';
import { SetOrderDateDialog } from './SetOrderDateDialog';
import { usePurchaseItemBucketOptions } from './usePurchaseItemBucketOptions';

interface PurchaseItemsTabProps {
  binding: PurchasesBinding;
  purchase: PurchaseDetail;
}

// Whether an item may be released: not released yet and allocated in full
function isReleasable(item: PurchaseItemTableRow): boolean {
  return item.releasedAt === null && item.allocatedPrimaryQty >= item.primaryQty;
}

const OTHER_GROUP_TIP = 'Another purchasing group buys this item; only its buyers can change it.';

// The tip of a bulk action some of whose picked items it can't take, or nothing when it takes them all
function ineligibleTip(rows: PurchaseItemTableRow[], eligible: (item: PurchaseItemTableRow) => boolean, why: string) {
  const ineligible = rows.filter((item) => !eligible(item)).length;
  return ineligible > 0 ? `${pluralize('picked item', ineligible, true)} ${why}; untick them first.` : undefined;
}

// The purchase's items a page at a time, narrowed to how far they have got: each with its progress, the suppliers it
// is allocated to and how many have quoted it; items are added, edited and allocated while the purchase is open, and
// picked ones released for ordering once fully allocated (or taken back while nothing of them is past a draft PO)
export const PurchaseItemsTab: React.FC<PurchaseItemsTabProps> = ({ binding, purchase }) => {
  const { permissions } = binding;
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const featurePaths = useFeaturePaths();
  const addDialog = useDialog();
  // opens for the items ticked then, and clears their selection once they are released
  const releaseDialog = useDataDialog<{ items: PurchaseItemTableRow[]; clear: () => void }>();
  const orderDateDialog = useDataDialog<{ items: PurchaseItemTableRow[]; clear: () => void }>();
  const itemsQuery = binding.usePurchaseItemsTable(purchase.id);
  const removeMutation = binding.useRemoveItem();
  const bulkRemoveMutation = binding.useBulkRemoveItems();
  const unreleaseMutation = binding.useUnreleaseItems();
  const preferredMutation = binding.useAddAllocationsFromPreferred();
  const confirm = useConfirm();
  const { data: actions } = binding.usePurchaseActions(purchase.id);
  const availableActions = actions.availableActions;
  const closedTip = `The purchase is ${purchaseStatusConfig[purchase.status].label.toLowerCase()}.`;
  const canEditItems = availableActions.includes(PurchaseActionValues.EDIT_ITEMS);
  const canAllocate = availableActions.includes(PurchaseActionValues.EDIT_ALLOCATIONS);
  const canRelease = availableActions.includes(PurchaseActionValues.RELEASE_ITEMS);
  const releaseBlocker = actions.blockers.release ?? closedTip;
  const isOpen = purchase.status === PurchaseStatusValues.OPEN;

  const bucketOptions = usePurchaseItemBucketOptions(binding, purchase.id);
  const [bySupplier, setBySupplier] = useState(true);

  const columns = useMemo<ColumnDef<PurchaseItemTableRow>[]>(
    () => [
      getSelectionColumn<PurchaseItemTableRow>(),
      {
        accessorKey: 'inventoryItemName',
        header: 'Item',
        enableSorting: true,
        size: 260,
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="inline-flex items-center justify-center gap-1.5">
              {row.original.inventoryItemName}
              {row.original.problems.length > 0 && <PurchaseItemProblems problems={row.original.problems} />}
            </span>
            <StringCell value={row.original.inventoryItemCode} mono className="text-xs text-muted-foreground" />
            {purchase.quotationsRequired && (
              <Typography
                variant="caption"
                align="center"
                intent={row.original.quotingSupplierCount >= purchase.minQuotations ? 'muted' : 'warning'}
              >
                {`${row.original.quotingSupplierCount} of ${purchase.minQuotations} quoted`}
              </Typography>
            )}
          </div>
        ),
      },
      {
        id: 'progress',
        header: () => (
          <div className="flex flex-col items-center gap-1">
            <span>Progress</span>
            <SegmentedProgressKey
              items={PURCHASE_PROGRESS.segments}
              trackLabel={PURCHASE_PROGRESS.track.label}
              className="justify-center font-normal"
            />
          </div>
        ),
        size: 460,
        meta: { grow: true, label: 'Progress' },
        cell: ({ row }) => <PurchaseItemProgress item={row.original} bySupplier={bySupplier} />,
      },
      {
        accessorKey: 'neededBy',
        header: 'Needed By',
        enableSorting: true,
        cell: ({ row }) => <DateCell value={row.original.neededBy} />,
      },
      {
        accessorKey: 'defaultOrderDate',
        header: 'Order Date',
        enableSorting: false,
        cell: ({ row }) => <DateCell value={row.original.defaultOrderDate} />,
      },
      {
        id: 'actions',
        header: '',
        enableHiding: false,
        cell: ({ row }) => {
          const item = row.original;
          const isFullyAllocated = item.allocatedPrimaryQty >= item.primaryQty;
          const isOtherGroup = !item.isCallersGroup;
          const blocked = item.problems.find(
            (problem) => problem.code === PurchaseItemProblemCodeValues.PURCHASING_BLOCKED,
          );
          return (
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
                      purchase,
                      `items/${buildSlug(item.inventoryItemName, item.id)}`,
                    );
                    if (itemPath) navigate(itemPath);
                  },
                },
                {
                  id: 'allocate',
                  icon: Plus,
                  label: 'Allocate',
                  permission: permissions.edit,
                  disabled:
                    isOtherGroup ||
                    !canAllocate ||
                    item.releasedAt !== null ||
                    isFullyAllocated ||
                    blocked !== undefined,
                  disabledTip: isOtherGroup
                    ? OTHER_GROUP_TIP
                    : !canAllocate
                      ? closedTip
                      : item.releasedAt !== null
                        ? allocationLockTip(purchase)
                        : (blocked?.detail ?? 'The whole quantity is allocated.'),
                  dialog: {
                    title: 'Allocate to Supplier',
                    description: `Source part of ${item.inventoryItemName} from a supplier enrolled at the site.`,
                    className: 'max-w-2xl',
                    content: (close) => (
                      <AddAllocationDialog
                        binding={binding}
                        purchase={purchase}
                        item={item}
                        onSuccess={close}
                        onCancel={close}
                      />
                    ),
                  },
                },
                {
                  id: 'edit',
                  icon: Pencil,
                  label: 'Edit',
                  permission: permissions.edit,
                  disabled: isOtherGroup || !canEditItems,
                  disabledTip: isOtherGroup ? OTHER_GROUP_TIP : closedTip,
                  dialog: {
                    title: 'Edit Item',
                    description: `Change how much ${item.inventoryItemName} the purchase needs.`,
                    content: (close) => (
                      <EditPurchaseItemDialog
                        binding={binding}
                        purchase={purchase}
                        item={item}
                        onSuccess={close}
                        onCancel={close}
                      />
                    ),
                  },
                },
                {
                  id: 'remove',
                  icon: Trash2,
                  label: 'Remove',
                  variant: 'destructive',
                  permission: permissions.edit,
                  disabled: isOtherGroup || !canEditItems || item.allocatedPrimaryQty > 0,
                  disabledTip: isOtherGroup
                    ? OTHER_GROUP_TIP
                    : canEditItems
                      ? 'Part of it is allocated; remove its allocations first.'
                      : closedTip,
                  confirm: {
                    title: `Remove "${item.inventoryItemName}"?`,
                    description: `${item.inventoryItemName} is removed from the purchase.`,
                    confirmLabel: 'Remove',
                    variant: 'destructive',
                  },
                  onClick: () => removeMutation.mutateAsync({ id: purchase.id, itemId: item.id }),
                },
              ]}
            />
          );
        },
      },
    ],
    [
      binding,
      purchase,
      permissions,
      bySupplier,
      canAllocate,
      canEditItems,
      closedTip,
      navigate,
      featurePaths,
      removeMutation.mutateAsync,
    ],
  );

  const itemsTable = useDataTable({
    columns,
    slug: binding.purchaseTableSlug(purchase.id, 'items'),
    label: 'item',
    query: itemsQuery,
    // Any item of an open purchase; each bulk action says which picked items it can't take
    enableRowSelection: () => isOpen,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: binding.purchaseTableKeys.items(purchase.id) }),
  });

  const addAction = (
    <Button
      size="sm"
      permission={permissions.edit}
      startAdornment={<Plus className="size-4" />}
      onClick={addDialog.open}
      disabled={!canEditItems}
      disabledTip={closedTip}
    >
      Add Item
    </Button>
  );

  return (
    <>
      <DataTable
        table={itemsTable}
        mode="tab"
        permission={permissions.view}
        contextBar={
          <>
            <SelectFilter key="bucket" name="bucket" label="Progress" options={bucketOptions} mode="context" />
            <PurchasingGroupFilter key="purchasingGroupId" label="Group" placeholder="All" multiple mode="context" />
          </>
        }
        searchConfig={{
          columns: [
            { id: 'inventoryItemName', label: 'Item' },
            { id: 'inventoryItemCode', label: 'Code' },
          ],
          searchAll: true,
        }}
        filters={[
          <ValueFilter key="inventoryItemName" name="inventoryItemName" label="Item Name" fieldType="string" />,
          <CategoryFilter key="categoryId" />,
          <binding.SupplierFilter key="supplierId" />,
        ]}
        toolbarActions={{
          actions: (
            <div className="flex items-center gap-2">
              <StatusSwitch
                checked={bySupplier}
                onCheckedChange={setBySupplier}
                ariaLabel="Split progress by supplier"
                activeLabel="By Supplier"
                inactiveLabel="Combined"
                tone="info"
              />
              <Button
                shortcut="n"
                size="sm"
                variant="outline"
                permission={permissions.edit}
                startAdornment={<ListPlus className="size-4" />}
                onClick={() => {
                  const addPath = purchasePath(featurePaths, purchase, 'items/add');
                  if (addPath) navigate(addPath);
                }}
                disabled={!canEditItems}
                disabledTip={closedTip}
              >
                Add Items
              </Button>
              {addAction}
            </div>
          ),
        }}
        selectActions={(_rows, selection) => {
          const otherGroupTip = ineligibleTip(
            selection.rows,
            (item) => item.isCallersGroup,
            'are bought by another purchasing group',
          );
          const removeTip = canEditItems
            ? (otherGroupTip ??
              ineligibleTip(selection.rows, (item) => item.allocatedPrimaryQty === 0, 'have allocations'))
            : closedTip;
          const orderDateTip = canEditItems ? otherGroupTip : closedTip;
          const releaseTip = canRelease
            ? (otherGroupTip ??
              ineligibleTip(selection.rows, isReleasable, 'are released already or not fully allocated'))
            : releaseBlocker;
          const preferredTip = !canAllocate
            ? closedTip
            : purchase.quotationsRequired
              ? 'This purchase allocates from quotations.'
              : (otherGroupTip ??
                ineligibleTip(selection.rows, (item) => item.releasedAt === null, 'are released already'));
          const unreleaseTip = isOpen
            ? (otherGroupTip ?? ineligibleTip(selection.rows, (item) => item.releasedAt !== null, 'are not released'))
            : closedTip;
          return (
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="destructive"
                permission={permissions.edit}
                startAdornment={<Trash2 className="size-4" />}
                isLoading={bulkRemoveMutation.isPending}
                disabled={removeTip !== undefined}
                disabledTip={removeTip}
                onClick={() => {
                  void confirm({
                    title: `Remove ${pluralize('item', selection.ids.length, true)}?`,
                    description: `They are removed from "${purchase.purchaseNumber}" in one go.`,
                    confirmLabel: 'Remove',
                    variant: 'destructive',
                    onConfirm: () =>
                      bulkRemoveMutation.mutateAsync(
                        { id: purchase.id, itemIds: selection.ids },
                        { onSuccess: () => selection.clear() },
                      ),
                  });
                }}
              >
                Remove
              </Button>
              <Button
                size="sm"
                variant="outline"
                permission={permissions.edit}
                startAdornment={<Undo2 className="size-4" />}
                isLoading={unreleaseMutation.isPending}
                disabled={unreleaseTip !== undefined}
                disabledTip={unreleaseTip}
                onClick={() => {
                  void confirm({
                    title: `Unrelease ${pluralize('item', selection.ids.length, true)}?`,
                    description:
                      'They come off their draft purchase orders and go back to allocating; items already on a sent purchase order stay released.',
                    confirmLabel: 'Unrelease',
                    onConfirm: () =>
                      unreleaseMutation.mutateAsync(
                        { id: purchase.id, itemIds: selection.ids },
                        { onSuccess: () => selection.clear() },
                      ),
                  });
                }}
              >
                Unrelease
              </Button>
              <Button
                size="sm"
                variant="outline"
                permission={permissions.edit}
                startAdornment={<CalendarDays className="size-4" />}
                disabled={orderDateTip !== undefined}
                disabledTip={orderDateTip}
                onClick={() => orderDateDialog.open({ items: selection.rows, clear: selection.clear })}
              >
                Set Order Date
              </Button>
              <Button
                size="sm"
                variant="outline"
                permission={permissions.edit}
                startAdornment={<Star className="size-4" />}
                isLoading={preferredMutation.isPending}
                disabled={preferredTip !== undefined}
                disabledTip={preferredTip}
                onClick={() =>
                  preferredMutation.mutate(
                    { id: purchase.id, purchaseItemIds: selection.ids },
                    { onSuccess: () => selection.clear() },
                  )
                }
              >
                Allocate to Preferred
              </Button>
              <Button
                size="sm"
                permission={permissions.edit}
                startAdornment={<Send className="size-4" />}
                disabled={releaseTip !== undefined}
                disabledTip={releaseTip}
                onClick={() => releaseDialog.open({ items: selection.rows, clear: selection.clear })}
              >
                Release
              </Button>
            </div>
          );
        }}
        emptyStateConfig={{
          icon: ListPlus,
          title: 'No items',
          description: "Add what the site needs, in each item's primary unit, then allocate it to suppliers.",
          action: addAction,
        }}
      />
      <Dialog
        handle={addDialog}
        className="max-w-2xl"
        icon={ListPlus}
        title="Add Item"
        description="Add an item to the purchase."
        content={(close) => (
          <AddPurchaseItemDialog binding={binding} purchase={purchase} onSuccess={close} onCancel={close} />
        )}
      />
      <Dialog
        handle={orderDateDialog}
        icon={CalendarDays}
        title="Set Order Date"
        description="The day the supplier was ordered, for the ticked items; prices are looked up on it. New allocations take it, and allocations not released yet that were on the old date move to it and are priced again."
        render={(close, picked) => (
          <SetOrderDateDialog
            binding={binding}
            purchase={purchase}
            items={picked.items}
            onSuccess={() => {
              picked.clear();
              close();
            }}
            onCancel={close}
          />
        )}
      />
      <Dialog
        handle={releaseDialog}
        className="max-w-2xl"
        icon={Send}
        title="Release Items"
        description="Released items join their suppliers' draft purchase orders at the site, one per supplier and currency; review and send the drafts from Purchase Orders."
        render={(close, releasing) => (
          <ReleaseItemsDialog
            binding={binding}
            purchase={purchase}
            items={releasing.items}
            onSuccess={() => {
              releasing.clear();
              close();
            }}
            onCancel={close}
          />
        )}
      />
    </>
  );
};
