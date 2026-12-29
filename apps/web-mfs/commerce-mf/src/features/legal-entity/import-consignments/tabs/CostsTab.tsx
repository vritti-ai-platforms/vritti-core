import { LE_IMPORT_CONSIGNMENTS } from '@vritti/commerce-permissions/import-consignments';
import { useFeaturePaths } from '@vritti/platform-ui';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, CurrencyCell, DataTable, RowActions, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDataDialog, useDialog } from '@vritti/quantum-ui/hooks';
import { buildSlug } from '@vritti/quantum-ui/slug';
import { Pencil, Plus, Trash2, Truck } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { DocumentBadge } from '@/components/DocumentBadge';
import { useDeleteImportCost, useImportCosts } from '@/hooks/legal-entity/import-consignments';
import { DELIVERY_COST_DISTRIBUTION_LABELS } from '@/schemas/delivery-costs';
import { IMPORT_COST_CATEGORY_LABELS, type ImportConsignment, type ImportCost } from '@/schemas/import-consignments';
import { supplierBillingPath } from '@/utils/featurePaths';
import { ImportCostForm } from '../forms/ImportCostForm';

const INVOICED_TIP = 'An invoice names this cost; take its line off the invoice first.';

interface CostsTabProps {
  consignment: ImportConsignment;
}

// What a consignment costs to bring in besides duty: who bills it, what was agreed and invoiced, and what stock took
export const CostsTab: React.FC<CostsTabProps> = ({ consignment }) => {
  const featurePaths = useFeaturePaths();
  const costsQuery = useImportCosts(consignment.id);
  const addDialog = useDialog();
  const editDialog = useDataDialog<ImportCost>();
  const deleteMutation = useDeleteImportCost();
  const openEdit = editDialog.open;
  const deleteCost = deleteMutation.mutateAsync;

  const columns = useMemo<ColumnDef<ImportCost>[]>(
    () => [
      {
        accessorKey: 'category',
        header: 'Cost',
        meta: { grow: true },
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="flex items-center gap-2">
              {IMPORT_COST_CATEGORY_LABELS[row.original.category]}
              {row.original.inCustomsValue && <Badge variant="outline">In Customs Value</Badge>}
            </span>
            {row.original.description && (
              <span className="text-xs text-muted-foreground">{row.original.description}</span>
            )}
          </div>
        ),
      },
      { accessorKey: 'payeeSupplierName', header: 'Billed By' },
      {
        accessorKey: 'distribution',
        header: 'Shared',
        cell: ({ row }) => DELIVERY_COST_DISTRIBUTION_LABELS[row.original.distribution],
      },
      { accessorKey: 'amount', header: 'Agreed', cell: ({ row }) => <CurrencyCell value={row.original.amount} /> },
      {
        accessorKey: 'value',
        header: `In ${consignment.currencyCode}`,
        cell: ({ row }) => <CurrencyCell value={row.original.value} />,
      },
      {
        id: 'invoiced',
        header: 'Invoiced',
        cell: ({ row }) => {
          const { invoice, invoicedValue } = row.original;
          return (
            <div className="flex flex-col items-start gap-1">
              <CurrencyCell value={invoicedValue} />
              {invoice && (
                <DocumentBadge
                  path={supplierBillingPath(featurePaths, buildSlug(invoice.documentNumber, invoice.id))}
                  label={invoice.documentNumber}
                />
              )}
            </div>
          );
        },
      },
      {
        accessorKey: 'landedValue',
        header: 'On Stock',
        cell: ({ row }) => <CurrencyCell value={row.original.landedValue} />,
      },
      {
        id: 'actions',
        header: '',
        enableHiding: false,
        cell: ({ row }) => (
          <RowActions
            actions={[
              {
                id: 'edit',
                icon: Pencil,
                label: 'Edit',
                permission: LE_IMPORT_CONSIGNMENTS.costs.edit,
                disabled: row.original.invoice !== null,
                disabledTip: INVOICED_TIP,
                onClick: () => openEdit(row.original),
              },
              {
                id: 'delete',
                icon: Trash2,
                label: 'Delete',
                variant: 'destructive',
                permission: LE_IMPORT_CONSIGNMENTS.costs.delete,
                disabled: row.original.invoice !== null,
                disabledTip: INVOICED_TIP,
                confirm: {
                  title: `Delete this ${IMPORT_COST_CATEGORY_LABELS[row.original.category].toLowerCase()} cost?`,
                  description: 'It is also taken off the stock already received on this import.',
                  confirmLabel: 'Delete',
                  variant: 'destructive',
                },
                onClick: () => deleteCost({ consignmentId: consignment.id, costId: row.original.id }),
              },
            ]}
          />
        ),
      },
    ],
    [consignment.id, consignment.currencyCode, featurePaths, openEdit, deleteCost],
  );

  const costs = costsQuery.data;
  const costsTable = useDataTable({
    columns,
    query: {
      data: costs && { result: costs, count: costs.length },
      isLoading: costsQuery.isLoading,
      isFetching: costsQuery.isFetching,
    },
    slug: 'commerce-le-import-consignment-costs',
    label: 'cost',
    enableRowSelection: false,
    enableSorting: false,
  });

  const addAction = (
    <Button
      shortcut="n"
      size="sm"
      permission={LE_IMPORT_CONSIGNMENTS.costs.add}
      startAdornment={<Plus className="size-4" />}
      onClick={addDialog.open}
    >
      Add Cost
    </Button>
  );

  return (
    <>
      <DataTable
        table={costsTable}
        mode="tab"
        permission={LE_IMPORT_CONSIGNMENTS.costs.view}
        toolbarActions={{ actions: addAction }}
        emptyStateConfig={{
          icon: Truck,
          title: 'No costs',
          description: 'Add the freight, insurance and customs clearance of this import. Duty is worked out by itself.',
          action: addAction,
        }}
      />
      <Dialog
        handle={addDialog}
        icon={Truck}
        title="Add Cost"
        className="max-w-2xl"
        description="The goods of this import share it, including those already received."
        content={(close) => <ImportCostForm consignment={consignment} onSuccess={close} onCancel={close} />}
      />
      <Dialog
        handle={editDialog}
        icon={Pencil}
        title={(cost) => `Edit ${IMPORT_COST_CATEGORY_LABELS[cost.category]}`}
        className="max-w-2xl"
        description="Goods already received take the difference."
        render={(close, cost) => (
          <ImportCostForm consignment={consignment} cost={cost} onSuccess={close} onCancel={close} />
        )}
      />
    </>
  );
};
