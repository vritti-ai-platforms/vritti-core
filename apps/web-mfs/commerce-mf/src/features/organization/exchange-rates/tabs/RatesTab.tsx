import { useQueryClient } from '@tanstack/react-query';
import { ORG_EXCHANGE_RATES } from '@vritti/commerce-permissions/exchange-rates';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  DataTable,
  DateCell,
  NumberCell,
  RowActions,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDataDialog, useDialog } from '@vritti/quantum-ui/hooks';
import { CurrencyFilter } from '@vritti/quantum-ui/selects/currency';
import { ArrowLeftRight, Pencil, Plus, Trash2 } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import {
  EXCHANGE_RATES_TABLE_KEY,
  useDeleteExchangeRate,
  useExchangeRatesTable,
} from '@/hooks/organization/exchange-rates';
import type { ExchangeRate } from '@/schemas/exchange-rates';
import { ExchangeRateTypeFilter } from '@/selectors/exchange-rate-type';
import { rateOfRatio } from '@/utils/exchangeRatio';
import { AddExchangeRateForm, EditExchangeRateForm } from '../forms/ExchangeRateForms';

// The organization's exchange rates, the latest first; the one in force today for its type and pair is marked
export const RatesTab: React.FC = () => {
  const queryClient = useQueryClient();
  const ratesQuery = useExchangeRatesTable();
  const addDialog = useDialog();
  const editDialog = useDataDialog<ExchangeRate>();
  const deleteMutation = useDeleteExchangeRate();
  const openEdit = editDialog.open;
  const deleteRate = deleteMutation.mutateAsync;

  const columns = useMemo<ColumnDef<ExchangeRate>[]>(
    () => [
      { accessorKey: 'rateTypeName', header: 'Rate Type' },
      {
        id: 'pair',
        header: 'Currencies',
        cell: ({ row }) => (
          <span className="font-mono">
            {row.original.fromCurrencyCode} → {row.original.toCurrencyCode}
          </span>
        ),
      },
      {
        id: 'rate',
        header: 'Rate',
        cell: ({ row }) => (
          <div className="flex flex-col">
            <NumberCell value={rateOfRatio(row.original)} />
            <span className="font-mono text-xs text-muted-foreground">
              {row.original.fromUnits} {row.original.fromCurrencyCode} = {row.original.toUnits}{' '}
              {row.original.toCurrencyCode}
            </span>
          </div>
        ),
      },
      {
        accessorKey: 'validFrom',
        header: 'Valid From',
        cell: ({ row }) => <DateCell value={row.original.validFrom} />,
        enableSorting: true,
      },
      {
        id: 'inForce',
        header: 'Status',
        cell: ({ row }) => (row.original.isInForce ? <Badge variant="success">In Force</Badge> : null),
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
                permission: ORG_EXCHANGE_RATES.edit,
                onClick: () => openEdit(row.original),
              },
              {
                id: 'delete',
                icon: Trash2,
                label: 'Delete',
                variant: 'destructive',
                permission: ORG_EXCHANGE_RATES.delete,
                confirm: {
                  title: 'Delete this rate?',
                  description:
                    'The rate before it for the same currencies applies again. Documents keep the rate they took.',
                  confirmLabel: 'Delete',
                  variant: 'destructive',
                },
                onClick: () => deleteRate(row.original.id),
              },
            ]}
          />
        ),
      },
    ],
    [openEdit, deleteRate],
  );

  const ratesTable = useDataTable({
    columns,
    query: ratesQuery,
    slug: 'commerce-exchange-rates',
    label: 'rate',
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: EXCHANGE_RATES_TABLE_KEY }),
  });

  const addAction = (
    <Button
      shortcut="n"
      size="sm"
      permission={ORG_EXCHANGE_RATES.add}
      startAdornment={<Plus className="size-4" />}
      onClick={addDialog.open}
    >
      Add Rate
    </Button>
  );

  return (
    <>
      <DataTable
        table={ratesTable}
        mode="tab"
        permission={ORG_EXCHANGE_RATES.view}
        filters={[
          <ExchangeRateTypeFilter key="rateTypeId" />,
          <CurrencyFilter key="fromCurrencyCode" name="fromCurrencyCode" label="From" />,
          <CurrencyFilter key="toCurrencyCode" name="toCurrencyCode" label="To" />,
        ]}
        toolbarActions={{ actions: addAction }}
        emptyStateConfig={{
          icon: ArrowLeftRight,
          title: 'No exchange rates',
          description: 'Add a rate type first, then the rates you convert at. A rate applies until a later one starts.',
          action: addAction,
        }}
      />
      <Dialog
        handle={addDialog}
        icon={ArrowLeftRight}
        title="Add Rate"
        description="It applies from its first day until a later rate for the same currencies starts."
        content={(close) => <AddExchangeRateForm onSuccess={close} onCancel={close} />}
      />
      <Dialog
        handle={editDialog}
        icon={Pencil}
        title={(rate) => `${rate.fromCurrencyCode} → ${rate.toCurrencyCode} · ${rate.rateTypeName}`}
        description="Corrects this rate. To change the rate from a later day, add a new one."
        render={(close, rate) => <EditExchangeRateForm rate={rate} onSuccess={close} onCancel={close} />}
      />
    </>
  );
};
