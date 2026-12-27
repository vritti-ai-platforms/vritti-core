import { useQueryClient } from '@tanstack/react-query';
import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import { type ColumnDef, DataTable, DateCell, RowActions, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDataDialog, useDialog } from '@vritti/quantum-ui/hooks';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { Pencil, Plus, Trash2, Truck } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { DeliveryCostRate } from '@/components/delivery-costs/DeliveryCostRate';
import {
  PO_SUPPLIER_DELIVERY_COSTS_TABLE_KEY,
  useDeleteSupplierDeliveryCost,
  useSupplierDeliveryCostsTable,
} from '@/hooks/purchasing-org/suppliers';
import {
  DELIVERY_COST_CALCULATION_OPTIONS,
  DELIVERY_COST_CATEGORY_LABELS,
  DELIVERY_COST_CATEGORY_OPTIONS,
  type SupplierDeliveryCost,
} from '@/schemas/delivery-costs';
import { AddDeliveryCostForm, EditDeliveryCostForm } from './DeliveryCostForm';

interface DeliveryCostsTabProps {
  supplierId: string;
  // The supplier's default order currency and every currency it is ordered in
  currencyCode: CurrencyCode;
  currencyCodes: CurrencyCode[];
}

// The freight and customs agreed with the supplier in the purchasing organization; purchase orders to it copy the
// ones in force on their order date
export const DeliveryCostsTab: React.FC<DeliveryCostsTabProps> = ({ supplierId, currencyCode, currencyCodes }) => {
  const queryClient = useQueryClient();
  const costsQuery = useSupplierDeliveryCostsTable(supplierId);
  const addDialog = useDialog();
  const editDialog = useDataDialog<SupplierDeliveryCost>();
  const deleteMutation = useDeleteSupplierDeliveryCost(supplierId);
  const openEdit = editDialog.open;
  const deleteCost = deleteMutation.mutateAsync;

  const columns = useMemo<ColumnDef<SupplierDeliveryCost>[]>(
    () => [
      {
        accessorKey: 'category',
        header: 'Cost',
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-medium">{DELIVERY_COST_CATEGORY_LABELS[row.original.category]}</span>
            <span className="font-mono text-xs text-muted-foreground">{row.original.currencyCode}</span>
          </div>
        ),
      },
      {
        id: 'appliesTo',
        header: 'For',
        cell: ({ row }) =>
          row.original.itemName ? (
            <div className="flex flex-col">
              <span>{row.original.itemName}</span>
              <span className="text-xs text-muted-foreground">{row.original.itemUomSymbol}</span>
            </div>
          ) : (
            'Everything ordered'
          ),
      },
      {
        accessorKey: 'calculation',
        header: 'Charged',
        cell: ({ row }) => (
          <div className="flex flex-col">
            <DeliveryCostRate rule={row.original} />
            {row.original.scales.length > 0 && (
              <span className="text-xs text-muted-foreground">
                {pluralize('break', row.original.scales.length, true)}
              </span>
            )}
          </div>
        ),
      },
      {
        id: 'payee',
        header: 'Paid To',
        cell: ({ row }) => (row.original.payeeSupplierName === null ? 'This supplier' : row.original.payeeSupplierName),
      },
      {
        accessorKey: 'validFrom',
        header: 'Valid From',
        cell: ({ row }) => <DateCell value={row.original.validFrom} />,
        enableSorting: true,
      },
      {
        accessorKey: 'validTo',
        header: 'Valid To',
        cell: ({ row }) => <DateCell value={row.original.validTo} />,
        enableSorting: true,
      },
      {
        id: 'inForce',
        header: 'Status',
        cell: ({ row }) =>
          row.original.isInForce ? (
            <Badge variant="success">In Force</Badge>
          ) : (
            <Badge variant="secondary">Not in Force</Badge>
          ),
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
                id: 'edit',
                icon: Pencil,
                label: 'Edit',
                permission: PO_SUPPLIERS.deliveryCosts.edit,
                onClick: () => openEdit(row.original),
              },
              {
                id: 'delete',
                icon: Trash2,
                label: 'Delete',
                variant: 'destructive',
                permission: PO_SUPPLIERS.deliveryCosts.delete,
                confirm: {
                  title: 'Delete this delivery cost?',
                  description: 'Purchase orders that already copied it keep their copy.',
                  confirmLabel: 'Delete',
                  variant: 'destructive',
                },
                onClick: () => deleteCost(row.original.id),
              },
            ]}
          />
        ),
      },
    ],
    [openEdit, deleteCost],
  );

  const costsTable = useDataTable({
    columns,
    query: costsQuery,
    slug: `commerce-po-supplier-${supplierId}-delivery-costs`,
    label: 'delivery cost',
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: PO_SUPPLIER_DELIVERY_COSTS_TABLE_KEY(supplierId) }),
  });

  const addAction = (
    <Button
      shortcut="n"
      size="sm"
      permission={PO_SUPPLIERS.deliveryCosts.add}
      startAdornment={<Plus className="size-4" />}
      onClick={addDialog.open}
    >
      Add Delivery Cost
    </Button>
  );

  return (
    <>
      <DataTable
        table={costsTable}
        mode="tab"
        permission={PO_SUPPLIERS.deliveryCosts.view}
        filters={[
          <SelectFilter
            key="category"
            name="category"
            label="Cost"
            multiple
            options={DELIVERY_COST_CATEGORY_OPTIONS}
          />,
          <SelectFilter
            key="calculation"
            name="calculation"
            label="Charged As"
            multiple
            options={DELIVERY_COST_CALCULATION_OPTIONS}
          />,
        ]}
        toolbarActions={{ actions: addAction }}
        emptyStateConfig={{
          icon: Truck,
          title: 'No delivery costs',
          description:
            'Add the freight or customs agreed with this supplier; new purchase orders to it will carry them.',
          action: addAction,
        }}
      />
      <Dialog
        handle={addDialog}
        icon={Truck}
        title="Add Delivery Cost"
        description="Freight or customs agreed with the supplier. Purchase orders to it start with the costs in force on their order date."
        className="max-w-3xl"
        content={(close) => (
          <AddDeliveryCostForm
            supplierId={supplierId}
            currencyCode={currencyCode}
            currencyCodes={currencyCodes}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
      <Dialog
        handle={editDialog}
        icon={Pencil}
        title={(cost) =>
          `${DELIVERY_COST_CATEGORY_LABELS[cost.category]} · ${cost.itemName === null ? 'Everything ordered' : cost.itemName}`
        }
        description="Purchase orders already made keep what they copied."
        className="max-w-3xl"
        render={(close, cost) => (
          <EditDeliveryCostForm supplierId={supplierId} cost={cost} onSuccess={close} onCancel={close} />
        )}
      />
    </>
  );
};
