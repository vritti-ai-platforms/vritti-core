import { useQueryClient } from '@tanstack/react-query';
import { useFeaturePaths } from '@vritti/platform-ui';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  DataTable,
  getSelectionColumn,
  type RowAction,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { filter } from '@vritti/quantum-ui/filter';
import { useConfirm, useDataDialog, useDialog } from '@vritti/quantum-ui/hooks';
import { IssuesIndicator } from '@vritti/quantum-ui/IssuesIndicator';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { SegmentedProgressKey } from '@vritti/quantum-ui/SegmentedProgress';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { StatusSwitch } from '@vritti/quantum-ui/StatusSwitch';
import { buildSlug } from '@vritti/quantum-ui/slug';
import { Typography } from '@vritti/quantum-ui/Typography';
import { ValueFilter } from '@vritti/quantum-ui/ValueFilter';
import { CalendarClock, CalendarDays, Eye, ListPlus, Pencil, Plus, Send, Star, Trash2, Undo2 } from 'lucide-react';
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
import { SiteFilter } from '@/selectors/site';
import { purchasePath } from '@/utils/featurePaths';
import { isProcessing, type ProcessingPurchasesBinding, type PurchasesBinding } from '../../bindings';
import { AddAllocationDialog } from '../../forms/AddAllocationDialog';
import { AddPurchaseItemDialog } from '../../forms/AddPurchaseItemDialog';
import { EditPurchaseItemDialog } from '../../forms/EditPurchaseItemDialog';
import { purchaseItemIssues } from '../../purchaseItemIssues';
import { allocationLockTip, buyingTip, ownerSite, PURCHASE_PROGRESS, purchaseChangeTip } from '../../purchaseState';
import { PurchaseScheduleCell } from '../../schedule/PurchaseScheduleCell';
import { itemScheduleDates } from '../../schedule/scheduleDates';
import { PurchaseItemProgress } from './PurchaseItemProgress';
import { ReleaseItemsDialog } from './ReleaseItemsDialog';
import { SetNeededByDialog } from './SetNeededByDialog';
import { SetOrderDateDialog } from './SetOrderDateDialog';
import { usePurchaseItemBucketOptions } from './usePurchaseItemBucketOptions';

interface PurchaseItemsTabProps {
  binding: PurchasesBinding;
  purchase: PurchaseDetail;
}

interface ProcessingItemsTabProps {
  binding: ProcessingPurchasesBinding;
  purchase: PurchaseDetail;
}

type PickedItems = { items: PurchaseItemTableRow[]; clear: () => void };

interface ProcessingSelectActionsProps extends ProcessingItemsTabProps {
  rows: PurchaseItemTableRow[];
  ids: string[];
  clear: () => void;
  otherGroupTip: string | undefined;
  onRelease: (picked: PickedItems) => void;
  onSetOrderDate: (picked: PickedItems) => void;
}

// Whether an item may be released: not released yet and allocated in full
function isReleasable(item: PurchaseItemTableRow): boolean {
  return item.releasedAt === null && item.allocatedPrimaryQty >= item.primaryQty;
}

const OTHER_GROUP_TIP = 'Another purchasing group buys this item; only its buyers can change it.';

const BUYING_STARTED_TIP = 'The purchasing organization has started buying it; only it can change it now.';

// The tip of a bulk action some of whose picked items it can't take, or nothing when it takes them all
function ineligibleTip(rows: PurchaseItemTableRow[], eligible: (item: PurchaseItemTableRow) => boolean, why: string) {
  const ineligible = rows.filter((item) => !eligible(item)).length;
  return ineligible > 0 ? `${pluralize('picked item', ineligible, true)} ${why}; untick them first.` : undefined;
}

// The bulk actions only the workspace that buys the purchase has: taking released items back, setting their order
// date, allocating them to their preferred suppliers and releasing them
const ProcessingSelectActions: React.FC<ProcessingSelectActionsProps> = ({
  binding,
  purchase,
  rows,
  ids,
  clear,
  otherGroupTip,
  onRelease,
  onSetOrderDate,
}) => {
  const { permissions } = binding;
  const confirm = useConfirm();
  const unreleaseMutation = binding.processing.useUnreleaseItems();
  const preferredMutation = binding.processing.useAddAllocationsFromPreferred();
  const { data: actions } = binding.usePurchaseActions(purchase.id);
  const closedTip = `The purchase is ${purchaseStatusConfig[purchase.status].label.toLowerCase()}.`;
  const canAllocate = actions.availableActions.includes(PurchaseActionValues.EDIT_ALLOCATIONS);
  const canRelease = actions.availableActions.includes(PurchaseActionValues.RELEASE_ITEMS);
  const isOpen = purchase.status === PurchaseStatusValues.OPEN;

  const orderDateTip = canAllocate ? otherGroupTip : buyingTip(purchase);
  const releaseTip = canRelease
    ? (otherGroupTip ?? ineligibleTip(rows, isReleasable, 'are released already or not fully allocated'))
    : (actions.blockers.release ?? closedTip);
  const preferredTip = !canAllocate
    ? buyingTip(purchase)
    : purchase.quotationsRequired
      ? 'This purchase allocates from quotations.'
      : (otherGroupTip ?? ineligibleTip(rows, (item) => item.releasedAt === null, 'are released already'));
  const unreleaseTip = isOpen
    ? (otherGroupTip ?? ineligibleTip(rows, (item) => item.releasedPrimaryQty > 0, 'have nothing released'))
    : closedTip;

  return (
    <>
      <Button
        size="sm"
        variant="outline"
        permission={binding.processing.permissions.release}
        startAdornment={<Undo2 className="size-4" />}
        isLoading={unreleaseMutation.isPending}
        disabled={unreleaseTip !== undefined}
        disabledTip={unreleaseTip}
        onClick={() => {
          void confirm({
            title: `Unrelease ${pluralize('item', ids.length, true)}?`,
            description:
              'Every released allocation of theirs comes off its draft purchase order and goes back to allocating; items already on a sent purchase order stay released.',
            confirmLabel: 'Unrelease',
            onConfirm: () => unreleaseMutation.mutateAsync({ id: purchase.id, itemIds: ids }, { onSuccess: clear }),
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
        onClick={() => onSetOrderDate({ items: rows, clear })}
      >
        Set Order Date
      </Button>
      <Button
        size="sm"
        variant="outline"
        permission={binding.processing.permissions.allocate}
        startAdornment={<Star className="size-4" />}
        isLoading={preferredMutation.isPending}
        disabled={preferredTip !== undefined}
        disabledTip={preferredTip}
        onClick={() => preferredMutation.mutate({ id: purchase.id, purchaseItemIds: ids }, { onSuccess: clear })}
      >
        Allocate to Preferred
      </Button>
      <Button
        size="sm"
        permission={binding.processing.permissions.release}
        startAdornment={<Send className="size-4" />}
        disabled={releaseTip !== undefined}
        disabledTip={releaseTip}
        onClick={() => onRelease({ items: rows, clear })}
      >
        Release
      </Button>
    </>
  );
};

// The purchase's items a page at a time, narrowed to how far they have got: each with its progress and the suppliers
// it is allocated to. Items are added, edited and removed while the purchase is open — at a site, on a purchase it
// raised and while the purchasing organization hasn't started buying them. The workspace that buys the purchase also
// allocates items, sees how many suppliers have quoted each, and releases picked ones for ordering once fully allocated
// (or takes them back while nothing of them is past a draft PO)
export const PurchaseItemsTab: React.FC<PurchaseItemsTabProps> = ({ binding, purchase }) => {
  const { permissions } = binding;
  const bucketOptions = usePurchaseItemBucketOptions(binding, purchase.id);
  const processing = isProcessing(binding) ? binding : null;
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const featurePaths = useFeaturePaths();
  const addDialog = useDialog();
  // opens for the items ticked then, and clears their selection once they are released
  const releaseDialog = useDataDialog<PickedItems>();
  const orderDateDialog = useDataDialog<PickedItems>();
  const neededByDialog = useDataDialog<PickedItems>();
  const itemsQuery = binding.usePurchaseItemsTable(purchase.id);
  const removeMutation = binding.useRemoveItem();
  const bulkRemoveMutation = binding.useBulkRemoveItems();
  const confirm = useConfirm();
  const { data: actions } = binding.usePurchaseActions(purchase.id);
  const availableActions = actions.availableActions;
  const changeTip = purchaseChangeTip(binding, purchase);
  const canEditItems = availableActions.includes(PurchaseActionValues.EDIT_ITEMS);
  const canAllocate = availableActions.includes(PurchaseActionValues.EDIT_ALLOCATIONS);
  const isOpen = purchase.status === PurchaseStatusValues.OPEN;
  const addItemsPath = purchasePath(featurePaths, purchase, 'items/add');
  const owningSite = ownerSite(purchase);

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
              <IssuesIndicator
                issues={purchaseItemIssues(row.original.problems)}
                title={row.original.inventoryItemName}
              />
            </span>
            <StringCell value={row.original.inventoryItemCode} mono className="text-xs text-muted-foreground" />
            {processing && purchase.quotationsRequired && (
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
      ...(binding.spansSites
        ? [
            {
              id: 'site',
              header: 'Site',
              size: 160,
              enableSorting: false,
              cell: ({ row }) => (
                <div className="flex flex-col">
                  <span>{row.original.siteName}</span>
                  <StringCell value={row.original.siteCode} mono className="text-xs text-muted-foreground" />
                </div>
              ),
            } satisfies ColumnDef<PurchaseItemTableRow>,
          ]
        : []),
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
        size: 350,
        meta: { grow: 7, label: 'Progress' },
        cell: ({ row }) => <PurchaseItemProgress item={row.original} bySupplier={bySupplier} />,
      },
      {
        accessorKey: 'neededBy',
        header: 'Schedule',
        size: 150,
        meta: { grow: 3 },
        enableSorting: true,
        cell: ({ row }) => <PurchaseScheduleCell dates={itemScheduleDates(row.original)} />,
      },
      {
        id: 'actions',
        header: '',
        enableHiding: false,
        cell: ({ row }) => {
          const item = row.original;
          const isFullyAllocated = item.allocatedPrimaryQty >= item.primaryQty;
          // The purchasing organization's buyers each work their own group's items; a site changes its items until
          // they are being bought
          const isOtherGroup = processing !== null && !item.isCallersGroup;
          const buyingStarted = processing === null && (item.allocatedPrimaryQty > 0 || item.releasedAt !== null);
          const blocked = item.problems.find(
            (problem) => problem.code === PurchaseItemProblemCodeValues.PURCHASING_BLOCKED,
          );
          const allocate: RowAction[] = processing
            ? [
                {
                  id: 'allocate',
                  icon: Plus,
                  label: 'Allocate',
                  permission: processing.processing.permissions.allocate,
                  disabled:
                    isOtherGroup ||
                    !canAllocate ||
                    item.releasedAt !== null ||
                    isFullyAllocated ||
                    blocked !== undefined,
                  disabledTip: isOtherGroup
                    ? OTHER_GROUP_TIP
                    : !canAllocate
                      ? buyingTip(purchase)
                      : item.releasedAt !== null
                        ? allocationLockTip(purchase)
                        : (blocked?.detail ?? 'The whole quantity is allocated.'),
                  dialog: {
                    title: 'Allocate to Supplier',
                    description: `Source part of ${item.inventoryItemName} from a supplier enrolled at the site.`,
                    className: 'max-w-2xl',
                    content: (close) => (
                      <AddAllocationDialog
                        binding={processing}
                        purchase={purchase}
                        item={item}
                        onSuccess={close}
                        onCancel={close}
                      />
                    ),
                  },
                },
              ]
            : [];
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
                ...allocate,
                {
                  id: 'edit',
                  icon: Pencil,
                  label: 'Edit',
                  permission: binding.itemPermissions.edit,
                  disabled: isOtherGroup || !canEditItems || buyingStarted,
                  disabledTip: isOtherGroup ? OTHER_GROUP_TIP : canEditItems ? BUYING_STARTED_TIP : changeTip,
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
                  permission: binding.itemPermissions.remove,
                  disabled: isOtherGroup || !canEditItems || item.allocatedPrimaryQty > 0,
                  disabledTip: isOtherGroup
                    ? OTHER_GROUP_TIP
                    : canEditItems
                      ? processing
                        ? 'Part of it is allocated; remove its allocations first.'
                        : BUYING_STARTED_TIP
                      : changeTip,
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
      processing,
      purchase,
      permissions,
      binding.spansSites,
      bySupplier,
      canAllocate,
      canEditItems,
      changeTip,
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
    // Any item of a purchase the workspace can change; each bulk action says which picked items it can't take
    enableRowSelection: () => isOpen && (processing !== null || canEditItems),
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: binding.purchaseTableKeys.items(purchase.id) }),
    ...(binding.spansSites && owningSite
      ? { defaultContext: [filter('siteId').isAnyOf([owningSite.id])], resetOnOpen: ['siteId'] }
      : {}),
  });

  const addAction = (
    <Button
      size="sm"
      permission={binding.itemPermissions.add}
      startAdornment={<Plus className="size-4" />}
      onClick={addDialog.open}
      disabled={!canEditItems}
      disabledTip={changeTip}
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
            {binding.spansSites &&
              (owningSite ? (
                <SiteFilter
                  key="siteId"
                  name="siteId"
                  label="Site"
                  multiple
                  mode="context"
                  disabled
                  disabledTip="A purchase raised by a site holds items for that site only"
                />
              ) : (
                <SiteFilter key="siteId" name="siteId" label="Site" placeholder="All" multiple mode="context" />
              ))}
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
              {addItemsPath && (
                <Button
                  shortcut="n"
                  size="sm"
                  variant="outline"
                  permission={binding.itemPermissions.add}
                  startAdornment={<ListPlus className="size-4" />}
                  onClick={() => navigate(addItemsPath)}
                  disabled={!canEditItems}
                  disabledTip={changeTip}
                >
                  Add Items
                </Button>
              )}
              {addAction}
            </div>
          ),
        }}
        selectActions={(_rows, selection) => {
          const otherGroupTip = processing
            ? ineligibleTip(selection.rows, (item) => item.isCallersGroup, 'are bought by another purchasing group')
            : undefined;
          const removeTip = canEditItems
            ? (otherGroupTip ??
              ineligibleTip(
                selection.rows,
                (item) => item.allocatedPrimaryQty === 0,
                processing ? 'have allocations' : 'are being bought',
              ))
            : changeTip;
          // The workspace that buys it sets its own groups' items; a site sets those not yet being bought
          const neededByTip = canEditItems
            ? processing
              ? otherGroupTip
              : ineligibleTip(
                  selection.rows,
                  (item) => item.allocatedPrimaryQty === 0 && item.releasedAt === null,
                  'are being bought',
                )
            : changeTip;
          return (
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="destructive"
                permission={binding.itemPermissions.remove}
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
                startAdornment={<CalendarClock className="size-4" />}
                disabled={neededByTip !== undefined}
                disabledTip={neededByTip}
                onClick={() => neededByDialog.open({ items: selection.rows, clear: selection.clear })}
              >
                Set Needed By
              </Button>
              {processing && (
                <ProcessingSelectActions
                  binding={processing}
                  purchase={purchase}
                  rows={selection.rows}
                  ids={selection.ids}
                  clear={selection.clear}
                  otherGroupTip={otherGroupTip}
                  onRelease={releaseDialog.open}
                  onSetOrderDate={orderDateDialog.open}
                />
              )}
            </div>
          );
        }}
        emptyStateConfig={{
          icon: ListPlus,
          title: 'No items',
          description: processing
            ? "Add what the site needs, in each item's primary unit, then allocate it to suppliers."
            : "Add what the site needs, in each item's primary unit; the purchasing organization buys it.",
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
        handle={neededByDialog}
        icon={CalendarClock}
        title="Set Needed By"
        description="The day the ticked items are needed at their site; their order-by dates follow it. Purchase orders already made keep their delivery dates."
        render={(close, picked) => (
          <SetNeededByDialog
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
      {processing && (
        <>
          <Dialog
            handle={orderDateDialog}
            icon={CalendarDays}
            title="Set Order Date"
            description="The day the supplier was ordered, for the ticked items; prices are looked up on it. New allocations take it, and allocations not released yet that were on the old date move to it and are priced again."
            render={(close, picked) => (
              <SetOrderDateDialog
                binding={processing}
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
                binding={processing}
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
      )}
    </>
  );
};
