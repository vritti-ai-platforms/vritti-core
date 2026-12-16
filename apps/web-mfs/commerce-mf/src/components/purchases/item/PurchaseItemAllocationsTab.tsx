import { useQueryClient } from '@tanstack/react-query';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  CurrencyCell,
  DataTable,
  DateCell,
  NumberCell,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import Decimal from '@vritti/quantum-ui/decimal';
import { useDialog, useFormatters } from '@vritti/quantum-ui/hooks';
import { Typography } from '@vritti/quantum-ui/Typography';
import { Pencil, Plus, Trash2, Truck } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import type { PurchaseDetail, PurchaseItemAllocationRow, PurchaseItemView } from '@/schemas/purchases';
import { isProcessing, type ProcessingPurchasesBinding, type PurchasesBinding } from '../bindings';
import { AddAllocationDialog } from '../forms/AddAllocationDialog';
import { EditAllocationDialog } from '../forms/EditAllocationDialog';
import { allocationLockTip, allocationState } from '../purchaseState';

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
}

interface AllocateActionProps {
  binding: ProcessingPurchasesBinding;
  purchase: PurchaseDetail;
  item: PurchaseItemView;
  canAllocate: boolean;
  allocateTip: string;
}

// Editing or removing an allocation while its item is not released
const AllocationRowActions: React.FC<AllocationRowActionsProps> = ({ binding, purchase, item, allocation }) => {
  const removeMutation = binding.processing.useRemoveAllocation();
  const lockTip = allocationLockTip(purchase);
  return (
    <RowActions
      actions={[
        {
          id: 'edit',
          icon: Pencil,
          label: 'Edit',
          permission: binding.permissions.edit,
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
          permission: binding.permissions.edit,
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

// Allocates part of the item to another supplier, with its dialog
const AllocateAction: React.FC<AllocateActionProps> = ({ binding, purchase, item, canAllocate, allocateTip }) => {
  const allocateDialog = useDialog();
  const isFullyAllocated = item.allocatedPrimaryQty >= item.primaryQty;
  return (
    <>
      <Button
        shortcut="n"
        size="sm"
        permission={binding.permissions.edit}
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
// item is not released and the site has not blocked buying it: the supplier and where its allocation stands, then the
// allocation — its unit named once, the quantity, scheme, free goods and price in it — and its progress in that unit: the
// POs it is on and what of it is ordered, received and invoiced; editable until the item is released, even once the site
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

  const columns = useMemo<ColumnDef<PurchaseItemAllocationRow>[]>(
    () => [
      {
        accessorKey: 'supplierName',
        header: 'Supplier',
        meta: { grow: true },
        cell: ({ row }) => {
          const state = allocationState(row.original, row.original.supplyingSite !== null);
          return (
            <div className="flex flex-col items-center gap-1">
              <span>{row.original.supplierName}</span>
              <div className="flex items-center gap-1.5">
                <Badge variant={state.variant}>{state.label}</Badge>
                {row.original.quotationNumber && <Badge variant="outline">{row.original.quotationNumber}</Badge>}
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
                <CurrencyCell value={row.original.unitPrice} />
              ) : (
                <Typography variant="caption" intent="muted">
                  On the invoice
                </Typography>
              ),
          },
          {
            accessorKey: 'orderDate',
            header: 'Order Date',
            size: 120,
            enableSorting: false,
            cell: ({ row }) => <DateCell value={row.original.orderDate} />,
          },
        ],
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
              const isTransfer = row.original.supplyingSite !== null;
              const numbers = isTransfer ? row.original.transferNumbers : row.original.poNumbers;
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
                  {isTransfer ? 'Not on a transfer' : 'Not on a PO'}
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
                <AllocationRowActions binding={processing} purchase={purchase} item={item} allocation={row.original} />
              ),
            } satisfies ColumnDef<PurchaseItemAllocationRow>,
          ]
        : []),
    ],
    [processing, purchase, item, fmt],
  );

  const allocationsTable = useDataTable({
    columns,
    slug: binding.purchaseItemTableSlug(purchase.id, item.id, 'allocations'),
    label: 'allocation',
    query: allocationsQuery,
    enableRowSelection: false,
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
    <DataTable
      table={allocationsTable}
      mode="tab"
      permission={permissions.view}
      filters={[<binding.SupplierFilter key="supplierId" />]}
      toolbarActions={allocateAction && { actions: allocateAction }}
      emptyStateConfig={{
        icon: Truck,
        title: 'Not allocated',
        description: processing
          ? "Allocate the item to suppliers enrolled at the site, each in that supplier's unit."
          : 'The purchasing organization allocates the item to its suppliers.',
        action: allocateAction,
      }}
    />
  );
};
