import { useQueryClient } from '@tanstack/react-query';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, DataTable, RowActions, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog, useFormatters } from '@vritti/quantum-ui/hooks';
import { Typography } from '@vritti/quantum-ui/Typography';
import { Pencil, Plus, Trash2, Truck } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import type { PurchaseDetail, PurchaseItemAllocationRow, PurchaseItemView } from '@/schemas/purchases';
import type { PurchasesBinding } from '../bindings';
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

// The item's allocations a page at a time, allocated to another supplier from the toolbar while the purchase is open, the
// item is not released and the site has not blocked buying it: the supplier and where its allocation stands, the ordering
// unit and quantity, the price and scheme, the POs it is on and what of it is ordered, received and invoiced; editable
// until the item is released, even once the site blocks buying the item, so its quantity can still come down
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
  const removeMutation = binding.useRemoveAllocation();
  const allocateDialog = useDialog();
  const isFullyAllocated = item.allocatedPrimaryQty >= item.primaryQty;
  const lockTip = allocationLockTip(purchase);

  const columns = useMemo<ColumnDef<PurchaseItemAllocationRow>[]>(
    () => [
      {
        accessorKey: 'supplierName',
        header: 'Supplier',
        meta: { grow: true },
        cell: ({ row }) => (
          <div className="flex flex-col items-start gap-1">
            <span>{row.original.supplierName}</span>
            <div className="flex items-center gap-1.5">
              <Badge variant={allocationState(row.original).variant}>{allocationState(row.original).label}</Badge>
              {row.original.quotationNumber && <Badge variant="outline">{row.original.quotationNumber}</Badge>}
            </div>
          </div>
        ),
      },
      {
        accessorKey: 'uomQty',
        header: 'Quantity',
        enableSorting: true,
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-mono">{`${fmt.number(row.original.uomQty).primary} ${row.original.uomSymbol}`}</span>
            <Typography variant="caption" intent="muted" className="font-mono">
              {fmt.quantity(row.original.display.primaryUomQty).primary}
            </Typography>
          </div>
        ),
      },
      {
        accessorKey: 'unitPrice',
        header: 'Unit Price',
        cell: ({ row }) =>
          row.original.isPriced ? (
            <span className="font-mono">{`${fmt.currency(row.original.unitPrice).primary} / ${row.original.uomSymbol}`}</span>
          ) : (
            <Typography variant="caption" intent="muted">
              Priced on the supplier invoice
            </Typography>
          ),
      },
      {
        accessorKey: 'hasScheme',
        header: 'Scheme',
        cell: ({ row }) =>
          row.original.hasScheme ? (
            <span className="font-mono">{`${fmt.number(row.original.schemeBuyQty).primary} + ${fmt.number(row.original.schemeFreeQty).primary}`}</span>
          ) : (
            <Typography variant="caption" intent="muted">
              —
            </Typography>
          ),
      },
      {
        id: 'purchaseOrders',
        header: 'Purchase Orders',
        cell: ({ row }) =>
          row.original.poNumbers.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1">
              {row.original.poNumbers.map((poNumber) => (
                <Badge key={poNumber} variant="outline">
                  {poNumber}
                </Badge>
              ))}
            </div>
          ) : (
            <Typography variant="caption" intent="muted">
              Not on a PO
            </Typography>
          ),
      },
      {
        id: 'orderedPrimaryQty',
        header: 'Ordered',
        cell: ({ row }) => (
          <span className="font-mono">{fmt.quantity(row.original.display.orderedPrimaryQty).primary}</span>
        ),
      },
      {
        accessorKey: 'receivedPrimaryQty',
        header: 'Received',
        cell: ({ row }) => (
          <span className="font-mono">{fmt.quantity(row.original.display.receivedPrimaryQty).primary}</span>
        ),
      },
      {
        accessorKey: 'invoicedPrimaryQty',
        header: 'Invoiced',
        cell: ({ row }) => (
          <span className="font-mono">{fmt.quantity(row.original.display.invoicedPrimaryQty).primary}</span>
        ),
      },
      {
        id: 'actions',
        header: '',
        enableHiding: false,
        cell: ({ row }) => {
          const allocation = row.original;
          return (
            <RowActions
              actions={[
                {
                  id: 'edit',
                  icon: Pencil,
                  label: 'Edit',
                  permission: permissions.edit,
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
                  permission: permissions.edit,
                  disabled: !allocation.isEditable,
                  disabledTip: lockTip,
                  confirm: {
                    title: `Remove ${allocation.supplierName}'s allocation?`,
                    description: `${item.inventoryItemName} is no longer sourced from ${allocation.supplierName} for this allocation.`,
                    confirmLabel: 'Remove',
                    variant: 'destructive',
                  },
                  onClick: () => removeMutation.mutate({ id: purchase.id, allocationId: allocation.id }),
                },
              ]}
            />
          );
        },
      },
    ],
    [binding, purchase, item, fmt, permissions.edit, lockTip, removeMutation.mutate],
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

  const allocateAction = (
    <Button
      size="sm"
      permission={permissions.edit}
      startAdornment={<Plus className="size-4" />}
      onClick={allocateDialog.open}
      disabled={!canAllocate || isFullyAllocated}
      disabledTip={canAllocate ? 'The whole quantity is allocated.' : allocateTip}
    >
      Allocate
    </Button>
  );

  return (
    <>
      <DataTable
        table={allocationsTable}
        mode="tab"
        permission={permissions.view}
        filters={[<binding.SupplierFilter key="supplierId" />]}
        toolbarActions={{ actions: allocateAction }}
        emptyStateConfig={{
          icon: Truck,
          title: 'Not allocated',
          description: "Allocate the item to suppliers enrolled at the site, each in that supplier's unit.",
          action: allocateAction,
        }}
      />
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
