import { useQueryClient } from '@tanstack/react-query';
import { ORG_EXCHANGE_RATES } from '@vritti/commerce-permissions/exchange-rates';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  DataTable,
  NumberCell,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDataDialog, useDialog } from '@vritti/quantum-ui/hooks';
import { Layers, Pencil, Plus, Trash2 } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import {
  EXCHANGE_RATE_TYPES_TABLE_KEY,
  useDeleteExchangeRateType,
  useExchangeRateTypesTable,
} from '@/hooks/organization/exchange-rates';
import type { ExchangeRateType } from '@/schemas/exchange-rates';
import { AddExchangeRateTypeForm, EditExchangeRateTypeForm } from '../forms/ExchangeRateTypeForms';

// What a rate type is the rate of, as badges
function usedBy(rateType: ExchangeRateType): string[] {
  return [
    rateType.usedByPurchasing ? 'Purchasing' : '',
    rateType.usedBySales ? 'Sales' : '',
    rateType.usedByInvoices ? 'Invoices' : '',
    rateType.usedByCustoms ? 'Customs' : '',
  ].filter(Boolean);
}

// The kinds of rate the organization keeps, each with how its rates are read and which documents convert at it
export const RateTypesTab: React.FC = () => {
  const queryClient = useQueryClient();
  const typesQuery = useExchangeRateTypesTable();
  const addDialog = useDialog();
  const editDialog = useDataDialog<ExchangeRateType>();
  const deleteMutation = useDeleteExchangeRateType();
  const openEdit = editDialog.open;
  const deleteType = deleteMutation.mutateAsync;

  const columns = useMemo<ColumnDef<ExchangeRateType>[]>(
    () => [
      { accessorKey: 'name', header: 'Name', enableSorting: true },
      { accessorKey: 'code', header: 'Code', cell: ({ row }) => <StringCell value={row.original.code} mono /> },
      {
        id: 'reading',
        header: 'Rates Are Read',
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span>{row.original.twoWay ? 'Both ways' : 'As entered only'}</span>
            {row.original.referenceCurrencyCode && (
              <span className="text-xs text-muted-foreground">Through {row.original.referenceCurrencyCode}</span>
            )}
          </div>
        ),
      },
      { accessorKey: 'rateCount', header: 'Rates', cell: ({ row }) => <NumberCell value={row.original.rateCount} /> },
      {
        id: 'usedBy',
        header: 'Used By',
        cell: ({ row }) => (
          <div className="flex flex-wrap gap-1">
            {usedBy(row.original).map((document) => (
              <Badge key={document} variant="secondary">
                {document}
              </Badge>
            ))}
          </div>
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
                permission: ORG_EXCHANGE_RATES.types.edit,
                onClick: () => openEdit(row.original),
              },
              {
                id: 'delete',
                icon: Trash2,
                label: 'Delete',
                variant: 'destructive',
                permission: ORG_EXCHANGE_RATES.types.delete,
                disabled: row.original.rateCount > 0,
                disabledTip: 'Delete its rates first',
                confirm: {
                  title: `Delete "${row.original.name}"?`,
                  description: 'A rate type documents convert at can be deleted only when it is the last one.',
                  confirmLabel: 'Delete',
                  variant: 'destructive',
                },
                onClick: () => deleteType(row.original.id),
              },
            ]}
          />
        ),
      },
    ],
    [openEdit, deleteType],
  );

  const typesTable = useDataTable({
    columns,
    query: typesQuery,
    slug: 'commerce-exchange-rate-types',
    label: 'rate type',
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: EXCHANGE_RATE_TYPES_TABLE_KEY }),
  });

  const addAction = (
    <Button
      shortcut="n"
      size="sm"
      permission={ORG_EXCHANGE_RATES.types.add}
      startAdornment={<Plus className="size-4" />}
      onClick={addDialog.open}
    >
      Add Rate Type
    </Button>
  );

  return (
    <>
      <DataTable
        table={typesTable}
        mode="tab"
        permission={ORG_EXCHANGE_RATES.types.view}
        searchConfig={{ columns: [{ id: 'name', label: 'Name' }], searchAll: true }}
        toolbarActions={{ actions: addAction }}
        emptyStateConfig={{
          icon: Layers,
          title: 'No rate types',
          description:
            'Add one rate type to start, e.g. Standard. Add more only if you keep a bank rate apart from it.',
          action: addAction,
        }}
      />
      <Dialog
        handle={addDialog}
        icon={Layers}
        title="Add Rate Type"
        description="A kind of rate you keep. The first one becomes the rate type every document converts at."
        content={(close) => <AddExchangeRateTypeForm onSuccess={close} onCancel={close} />}
      />
      <Dialog
        handle={editDialog}
        icon={Pencil}
        title={(rateType) => rateType.name}
        description="How its rates are read can change only as far as the rates it already has allow."
        render={(close, rateType) => (
          <EditExchangeRateTypeForm rateType={rateType} onSuccess={close} onCancel={close} />
        )}
      />
    </>
  );
};
