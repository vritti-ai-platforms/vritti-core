import { useQueryClient } from '@tanstack/react-query';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  CurrencyCell,
  DataTable,
  NumberCell,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import Decimal from '@vritti/quantum-ui/decimal';
import { useConfirm, useDataDialog, useDialog, useFormatters } from '@vritti/quantum-ui/hooks';
import { IssuesIndicator } from '@vritti/quantum-ui/IssuesIndicator';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { Typography } from '@vritti/quantum-ui/Typography';
import { Pencil, Plus, Send, Trash2, Truck, Undo2 } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { UnitPriceText } from '@/components/prices/UnitPriceText';
import {
  type InternalSupplyPrice,
  InternalSupplyPriceKindValues,
  LINE_PRICE_SOURCE_LABEL,
  PurchaseActionValues,
  PurchaseAllocationStateValues,
  type PurchaseDetail,
  type PurchaseItemAllocationRow,
  type PurchaseItemView,
  PurchaseStatusValues,
  purchaseStatusConfig,
} from '@/schemas/purchases';
import { isProcessing, type ProcessingPurchasesBinding, type PurchasesBinding } from '../bindings';
import { AddAllocationDialog } from '../forms/AddAllocationDialog';
import { EditAllocationDialog } from '../forms/EditAllocationDialog';
import { allocationState, releasedAllocationTip } from '../purchaseState';
import { PurchaseScheduleCell } from '../schedule/PurchaseScheduleCell';
import { allocationScheduleDates } from '../schedule/scheduleDates';
import { SUPPLY_PRICE_LABEL } from '../supplyPrice';
import { ReleaseAllocationsDialog } from './ReleaseAllocationsDialog';

// The price of an allocation that keeps none: what one of our own sites asks for it, or that the invoice brings it
const AllocationSupplyPriceCell = ({ supplyPrice }: { supplyPrice: InternalSupplyPrice | null }) => {
  if (supplyPrice === null || supplyPrice.kind === InternalSupplyPriceKindValues.NONE) {
    return (
      <Typography variant="caption" intent="muted">
        {supplyPrice === null ? 'On the invoice' : supplyPrice.reason}
      </Typography>
    );
  }
  return (
    <span className="flex flex-col">
      <CurrencyCell value={supplyPrice.unitPrice} />
      <Typography variant="caption" intent="muted">
        {SUPPLY_PRICE_LABEL[supplyPrice.kind]}
      </Typography>
    </span>
  );
};

interface PurchaseItemAllocationsTabProps {
  binding: PurchasesBinding;
  purchase: PurchaseDetail;
  item: PurchaseItemView;
  canAllocate: boolean;
  allocateTip: string;
}

interface AllocationRowActionsProps {
  binding: ProcessingPurchasesBinding;
  purchase: PurchaseDetail;
  item: PurchaseItemView;
  allocation: PurchaseItemAllocationRow;
  releaseTip: string | undefined;
}

type PickedAllocations = { allocations: PurchaseItemAllocationRow[]; clear: () => void };

interface AllocationSelectActionsProps {
  binding: ProcessingPurchasesBinding;
  purchase: PurchaseDetail;
  rows: PurchaseItemAllocationRow[];
  ids: string[];
  clear: () => void;
  releaseTip: string | undefined;
  onRelease: (picked: PickedAllocations) => void;
}

// Whether a released allocation is on a purchase order past its draft, so it can no longer be taken back
function isPastDraft(allocation: Pick<PurchaseItemAllocationRow, 'state'>): boolean {
  return (
    allocation.state !== PurchaseAllocationStateValues.NOT_RELEASED &&
    allocation.state !== PurchaseAllocationStateValues.READY &&
    allocation.state !== PurchaseAllocationStateValues.ON_DRAFT
  );
}

const PAST_DRAFT_TIP = 'It is on a purchase order past its draft; cancel what is ordered there instead.';

// The tip of an unrelease of an allocation: open purchase, released and not past a draft PO; nothing when it may go
function unreleaseTipOf(purchase: Pick<PurchaseDetail, 'status'>, allocation: PurchaseItemAllocationRow) {
  if (purchase.status !== PurchaseStatusValues.OPEN) {
    return `The purchase is ${purchaseStatusConfig[purchase.status].label.toLowerCase()}.`;
  }
  if (allocation.releasedAt === null) return 'It is not released.';
  return isPastDraft(allocation) ? PAST_DRAFT_TIP : undefined;
}

// The tip of a bulk action some of whose picked allocations it can't take, or nothing when it takes them all
function ineligibleTip(
  rows: PurchaseItemAllocationRow[],
  eligible: (allocation: PurchaseItemAllocationRow) => boolean,
  why: string,
) {
  const ineligible = rows.filter((allocation) => !eligible(allocation)).length;
  return ineligible > 0 ? `${pluralize('picked allocation', ineligible, true)} ${why}; untick them first.` : undefined;
}

interface AllocateActionProps {
  binding: ProcessingPurchasesBinding;
  purchase: PurchaseDetail;
  item: PurchaseItemView;
  canAllocate: boolean;
  allocateTip: string;
}

// Releasing an allocation on its own or taking it back, and editing or removing it while it is not released
const AllocationRowActions: React.FC<AllocationRowActionsProps> = ({
  binding,
  purchase,
  item,
  allocation,
  releaseTip,
}) => {
  const removeMutation = binding.processing.useRemoveAllocation();
  const unreleaseMutation = binding.processing.useUnreleaseAllocations();
  const lockTip = releasedAllocationTip(purchase);
  const unreleaseTip = unreleaseTipOf(purchase, allocation);
  return (
    <RowActions
      actions={[
        {
          id: 'release',
          icon: Send,
          label: 'Release',
          permission: binding.processing.permissions.release,
          disabled: releaseTip !== undefined || allocation.releasedAt !== null,
          disabledTip: releaseTip ?? 'It is released already.',
          dialog: {
            title: 'Release Allocation',
            description: `${allocation.supplierName}'s allocation joins its draft purchase order at the site; review and send the draft from Purchase Orders.`,
            className: 'max-w-2xl',
            content: (close) => (
              <ReleaseAllocationsDialog
                binding={binding}
                purchase={purchase}
                item={item}
                allocations={[allocation]}
                onSuccess={close}
                onCancel={close}
              />
            ),
          },
        },
        {
          id: 'unrelease',
          icon: Undo2,
          label: 'Unrelease',
          permission: binding.processing.permissions.release,
          disabled: unreleaseTip !== undefined,
          disabledTip: unreleaseTip,
          confirm: {
            title: `Unrelease ${allocation.supplierName}'s allocation?`,
            description:
              "It comes off its draft purchase order and goes back to allocating; the item's other allocations stay as they are.",
            confirmLabel: 'Unrelease',
          },
          onClick: () => unreleaseMutation.mutateAsync({ id: purchase.id, allocationIds: [allocation.id] }),
        },
        {
          id: 'edit',
          icon: Pencil,
          label: 'Edit',
          permission: binding.processing.permissions.allocate,
          disabled: !allocation.isEditable,
          disabledTip: lockTip,
          dialog: {
            title: 'Edit Allocation',
            description: `Change what ${allocation.supplierName} supplies of ${item.inventoryItemName}.`,
            className: 'max-w-2xl',
            content: (close) => (
              <EditAllocationDialog
                binding={binding}
                purchase={purchase}
                item={item}
                allocation={allocation}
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
          permission: binding.processing.permissions.allocate,
          disabled: !allocation.isEditable,
          disabledTip: lockTip,
          confirm: {
            title: `Remove ${allocation.supplierName}'s allocation?`,
            description: `${item.inventoryItemName} is no longer sourced from ${allocation.supplierName} for this allocation.`,
            confirmLabel: 'Remove',
            variant: 'destructive',
          },
          onClick: () => removeMutation.mutateAsync({ id: purchase.id, allocationId: allocation.id }),
        },
      ]}
    />
  );
};

// The bulk actions on ticked allocations: releasing them on their own and taking released ones back
const AllocationSelectActions: React.FC<AllocationSelectActionsProps> = ({
  binding,
  purchase,
  rows,
  ids,
  clear,
  releaseTip,
  onRelease,
}) => {
  const confirm = useConfirm();
  const unreleaseMutation = binding.processing.useUnreleaseAllocations();
  const bulkReleaseTip =
    releaseTip ?? ineligibleTip(rows, (allocation) => allocation.releasedAt === null, 'are released already');
  const unreleaseTip =
    purchase.status === PurchaseStatusValues.OPEN
      ? (ineligibleTip(rows, (allocation) => allocation.releasedAt !== null, 'are not released') ??
        ineligibleTip(rows, (allocation) => !isPastDraft(allocation), 'are on a purchase order past its draft'))
      : `The purchase is ${purchaseStatusConfig[purchase.status].label.toLowerCase()}.`;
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
            title: `Unrelease ${pluralize('allocation', ids.length, true)}?`,
            description: 'They come off their draft purchase orders and go back to allocating.',
            confirmLabel: 'Unrelease',
            onConfirm: () =>
              unreleaseMutation.mutateAsync({ id: purchase.id, allocationIds: ids }, { onSuccess: clear }),
          });
        }}
      >
        Unrelease
      </Button>
      <Button
        size="sm"
        permission={binding.processing.permissions.release}
        startAdornment={<Send className="size-4" />}
        disabled={bulkReleaseTip !== undefined}
        disabledTip={bulkReleaseTip}
        onClick={() => onRelease({ allocations: rows, clear })}
      >
        Release
      </Button>
    </>
  );
};

// Allocates part of the item to another supplier, with its dialog
const AllocateAction: React.FC<AllocateActionProps> = ({ binding, purchase, item, canAllocate, allocateTip }) => {
  const allocateDialog = useDialog();
  const isFullyAllocated = item.allocatedPrimaryQty >= item.primaryQty;
  return (
    <>
      <Button
        shortcut="n"
        size="sm"
        permission={binding.processing.permissions.allocate}
        startAdornment={<Plus className="size-4" />}
        onClick={allocateDialog.open}
        disabled={!canAllocate || isFullyAllocated}
        disabledTip={canAllocate ? 'The whole quantity is allocated.' : allocateTip}
      >
        Allocate
      </Button>
      <Dialog
        handle={allocateDialog}
        className="max-w-2xl"
        icon={Plus}
        title="Allocate to Supplier"
        description={`Source part of ${item.inventoryItemName} from a supplier enrolled at the site.`}
        content={(close) => (
          <AddAllocationDialog binding={binding} purchase={purchase} item={item} onSuccess={close} onCancel={close} />
        )}
      />
    </>
  );
};

// A primary quantity of an allocation's item in the unit the allocation is ordered in, so a row reads in one unit
function inAllocationUnit(allocation: PurchaseItemAllocationRow, primaryQty: number): number {
  if (allocation.primaryUomQty === 0) return primaryQty;
  return new Decimal(primaryQty).times(allocation.uomQty).div(allocation.primaryUomQty).toDecimalPlaces(3).toNumber();
}

// The item's allocations a page at a time, allocated to another supplier from the toolbar while the purchase is open, the
// item is not released in full and the site has not blocked buying it: the supplier and where its allocation stands, then
// the allocation — its unit named once, the quantity, scheme, free goods and price in it — and its progress in that unit:
// the POs it is on and what of it is ordered, received and invoiced. Each allocation is released on its own (or ticked
// ones together) and taken back while nothing of it is past a draft PO; editable until it is released, even once the site
// blocks buying the item, so its quantity can still come down. Only the workspace that buys the purchase allocates; a
// site reads them
export const PurchaseItemAllocationsTab: React.FC<PurchaseItemAllocationsTabProps> = ({
  binding,
  purchase,
  item,
  canAllocate,
  allocateTip,
}) => {
  const { permissions } = binding;
  const fmt = useFormatters();
  const queryClient = useQueryClient();
  const allocationsQuery = binding.usePurchaseItemAllocationsTable(purchase.id, item.id);
  const processing = isProcessing(binding) ? binding : null;
  const { data: actions } = binding.usePurchaseActions(purchase.id);
  // opens for the allocations ticked then, and clears their selection once they are released
  const releaseDialog = useDataDialog<PickedAllocations>();
  const releaseTip = actions.availableActions.includes(PurchaseActionValues.RELEASE_ITEMS)
    ? undefined
    : (actions.blockers.release ?? `The purchase is ${purchaseStatusConfig[purchase.status].label.toLowerCase()}.`);

  const columns = useMemo<ColumnDef<PurchaseItemAllocationRow>[]>(
    () => [
      {
        accessorKey: 'supplierName',
        header: 'Supplier',
        meta: { grow: true },
        cell: ({ row }) => {
          const state = allocationState(row.original);
          return (
            <div className="flex flex-col items-center gap-1">
              <span>{row.original.supplierName}</span>
              <div className="flex items-center gap-1.5">
                <Badge variant={state.variant}>{state.label}</Badge>
                {row.original.quotationNumber && <Badge variant="outline">{row.original.quotationNumber}</Badge>}
                <IssuesIndicator
                  title={row.original.supplierName}
                  issues={
                    row.original.lateToOrder
                      ? [
                          {
                            id: 'late-to-order',
                            title: 'Late to order',
                            detail:
                              "Past its order-by date: ordered now, its supplier's lead time can't get it here by the item's needed-by date.",
                          },
                        ]
                      : []
                  }
                />
              </div>
            </div>
          );
        },
      },
      {
        id: 'allocation',
        header: 'Allocation',
        columns: [
          {
            accessorKey: 'uomSymbol',
            header: 'Unit',
            size: 80,
            enableSorting: false,
            cell: ({ row }) => <StringCell value={row.original.uomSymbol} mono />,
          },
          {
            accessorKey: 'uomQty',
            header: 'Quantity',
            size: 110,
            cell: ({ row }) => {
              const allocation = row.original;
              return (
                <span className="flex flex-col items-center">
                  <NumberCell value={allocation.uomQty} />
                  {allocation.primaryUomQty !== allocation.uomQty && (
                    <span className="font-mono text-xs text-muted-foreground">
                      {fmt.quantity(allocation.display.primaryUomQty).primary}
                    </span>
                  )}
                </span>
              );
            },
          },
          {
            accessorKey: 'hasScheme',
            header: 'Scheme',
            size: 90,
            enableSorting: false,
            cell: ({ row }) =>
              row.original.hasScheme ? (
                <StringCell
                  value={`${fmt.number(row.original.schemeBuyQty).primary}+${fmt.number(row.original.schemeFreeQty).primary}`}
                  mono
                />
              ) : (
                <span className="text-muted-foreground">—</span>
              ),
          },
          {
            accessorKey: 'freePrimaryQty',
            header: 'Free',
            size: 80,
            enableSorting: false,
            cell: ({ row }) =>
              row.original.freePrimaryQty > 0 ? (
                <NumberCell value={inAllocationUnit(row.original, row.original.freePrimaryQty)} />
              ) : (
                <span className="text-muted-foreground">—</span>
              ),
          },
          {
            accessorKey: 'unitPrice',
            header: 'Unit Price',
            size: 120,
            cell: ({ row }) =>
              row.original.isPriced ? (
                <span className="flex flex-col">
                  <UnitPriceText unitPrice={row.original.unitPrice} contentPrice={row.original.contentPrice} />
                  {row.original.priceSource && (
                    <Typography variant="caption" intent="muted">
                      {LINE_PRICE_SOURCE_LABEL[row.original.priceSource]}
                    </Typography>
                  )}
                </span>
              ) : (
                <AllocationSupplyPriceCell supplyPrice={row.original.supplyPrice} />
              ),
          },
        ],
      },
      {
        id: 'schedule',
        header: 'Schedule',
        size: 240,
        enableSorting: false,
        cell: ({ row }) => <PurchaseScheduleCell dates={allocationScheduleDates(row.original, item.neededBy)} />,
      },
      {
        id: 'progress',
        header: 'Progress',
        columns: [
          {
            id: 'purchaseOrders',
            header: 'Orders',
            size: 150,
            enableSorting: false,
            cell: ({ row }) => {
              const numbers = row.original.poNumbers;
              return numbers.length > 0 ? (
                <div className="flex flex-wrap items-center justify-center gap-1">
                  {numbers.map((number) => (
                    <Badge key={number} variant="outline">
                      {number}
                    </Badge>
                  ))}
                </div>
              ) : (
                <Typography variant="caption" intent="muted">
                  Not on a PO
                </Typography>
              );
            },
          },
          {
            id: 'orderedPrimaryQty',
            header: 'Ordered',
            size: 90,
            enableSorting: false,
            cell: ({ row }) => <NumberCell value={inAllocationUnit(row.original, row.original.orderedPrimaryQty)} />,
          },
          {
            accessorKey: 'receivedPrimaryQty',
            header: 'Received',
            size: 90,
            cell: ({ row }) => <NumberCell value={inAllocationUnit(row.original, row.original.receivedPrimaryQty)} />,
          },
          {
            accessorKey: 'invoicedPrimaryQty',
            header: 'Invoiced',
            size: 90,
            cell: ({ row }) => <NumberCell value={inAllocationUnit(row.original, row.original.invoicedPrimaryQty)} />,
          },
        ],
      },
      ...(processing
        ? [
            {
              id: 'actions',
              header: '',
              enableHiding: false,
              cell: ({ row }) => (
                <AllocationRowActions
                  binding={processing}
                  purchase={purchase}
                  item={item}
                  allocation={row.original}
                  releaseTip={releaseTip}
                />
              ),
            } satisfies ColumnDef<PurchaseItemAllocationRow>,
          ]
        : []),
    ],
    [processing, purchase, item, fmt, releaseTip],
  );

  const allocationsTable = useDataTable({
    columns,
    slug: binding.purchaseItemTableSlug(purchase.id, item.id, 'allocations'),
    label: 'allocation',
    query: allocationsQuery,
    enableRowSelection: () => processing !== null && purchase.status === PurchaseStatusValues.OPEN,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () =>
      queryClient.invalidateQueries({ queryKey: binding.purchaseItemTableKeys.allocations(purchase.id, item.id) }),
  });

  const allocateAction = processing ? (
    <AllocateAction
      binding={processing}
      purchase={purchase}
      item={item}
      canAllocate={canAllocate}
      allocateTip={allocateTip}
    />
  ) : undefined;

  return (
    <>
      <DataTable
        table={allocationsTable}
        mode="tab"
        permission={permissions.view}
        filters={[<binding.SupplierFilter key="supplierId" />]}
        toolbarActions={allocateAction && { actions: allocateAction }}
        selectActions={
          processing
            ? (_rows, selection) => (
                <AllocationSelectActions
                  binding={processing}
                  purchase={purchase}
                  rows={selection.rows}
                  ids={selection.ids}
                  clear={selection.clear}
                  releaseTip={releaseTip}
                  onRelease={releaseDialog.open}
                />
              )
            : undefined
        }
        emptyStateConfig={{
          icon: Truck,
          title: 'Not allocated',
          description: processing
            ? "Allocate the item to suppliers enrolled at the site, each in that supplier's unit."
            : 'The purchasing organization allocates the item to its suppliers.',
          action: allocateAction,
        }}
      />
      {processing && (
        <Dialog
          handle={releaseDialog}
          className="max-w-2xl"
          icon={Send}
          title="Release Allocations"
          description="Released allocations join their suppliers' draft purchase orders at the site, one per supplier and currency; review and send the drafts from Purchase Orders."
          render={(close, releasing) => (
            <ReleaseAllocationsDialog
              binding={processing}
              purchase={purchase}
              item={item}
              allocations={releasing.allocations}
              onSuccess={() => {
                releasing.clear();
                close();
              }}
              onCancel={close}
            />
          )}
        />
      )}
    </>
  );
};
