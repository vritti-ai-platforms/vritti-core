import { useQueryClient } from '@tanstack/react-query';
import { ORG_STOCK_TRANSFERS } from '@vritti/commerce-permissions/stock-transfers';
import { Alert } from '@vritti/quantum-ui/Alert';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, CurrencyCell, DataTable, RowActions, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog, useFormatters } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { Pencil, Plus, Trash2, Truck } from 'lucide-react';
import { useMemo } from 'react';
import {
  E_WAY_BILL_THRESHOLDS_TABLE_KEY,
  useDeleteEWayBillThreshold,
  useEWayBillThresholdDefault,
  useEWayBillThresholdsTable,
} from '@/hooks/organization/e-way-bill-thresholds';
import type { EWayBillThresholdRow } from '@/schemas/e-way-bill-thresholds';
import { AddEWayBillThresholdDialog, EditEWayBillThresholdDialog } from './forms/EWayBillThresholdDialog';

// `…/stock-transfers` at the organization — the e-way bill thresholds of the states whose own differs from the default;
// a stock transfer issued from a state needs an e-way bill when it is worth more than that state's threshold
export const EWayBillThresholdsPage = () => {
  const queryClient = useQueryClient();
  const fmt = useFormatters();
  const addDialog = useDialog();
  const thresholdsTableQuery = useEWayBillThresholdsTable();
  const { data: defaultThreshold } = useEWayBillThresholdDefault();
  const deleteMutation = useDeleteEWayBillThreshold();

  const columns = useMemo<ColumnDef<EWayBillThresholdRow>[]>(
    () => [
      {
        id: 'jurisdiction',
        header: 'State',
        cell: ({ row }) => row.original.jurisdiction.name,
        meta: { grow: true },
      },
      {
        accessorKey: 'threshold',
        header: 'Threshold',
        cell: ({ row }) => <CurrencyCell value={row.original.threshold} />,
        enableSorting: true,
        size: 200,
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <RowActions
            actions={[
              {
                id: 'edit',
                icon: Pencil,
                label: 'Edit',
                permission: ORG_STOCK_TRANSFERS.settings.edit,
                dialog: {
                  title: `Edit ${row.original.jurisdiction.name} Threshold`,
                  description: 'Consignments issued from this state worth more need an e-way bill.',
                  content: (close) => (
                    <EditEWayBillThresholdDialog row={row.original} onSuccess={close} onCancel={close} />
                  ),
                },
              },
              {
                id: 'delete',
                icon: Trash2,
                label: 'Delete',
                variant: 'destructive',
                permission: ORG_STOCK_TRANSFERS.settings.edit,
                confirm: {
                  title: `Remove the ${row.original.jurisdiction.name} threshold?`,
                  description: 'Consignments from this state go back to the default threshold.',
                  confirmLabel: 'Remove',
                  variant: 'destructive',
                },
                onClick: () => deleteMutation.mutateAsync(row.original.id),
              },
            ]}
          />
        ),
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [deleteMutation.mutateAsync],
  );

  const thresholdsTable = useDataTable({
    columns,
    slug: 'commerce-org-e-way-bill-thresholds',
    label: 'threshold',
    query: thresholdsTableQuery,
    enableRowSelection: false,
    enableSorting: true,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: E_WAY_BILL_THRESHOLDS_TABLE_KEY }),
  });

  const addAction = (
    <Button
      shortcut="n"
      size="sm"
      permission={ORG_STOCK_TRANSFERS.settings.edit}
      startAdornment={<Plus className="size-4" />}
      onClick={addDialog.open}
    >
      Add Threshold
    </Button>
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="E-Way Bill Thresholds"
        description="The consignment value above which a stock transfer from a state needs an e-way bill"
      />

      {defaultThreshold && (
        <Alert
          variant="info"
          title={`Default threshold: ${fmt.currency(defaultThreshold.threshold).primary}`}
          description="Every state not listed below uses the default."
        />
      )}

      <DataTable
        table={thresholdsTable}
        permission={ORG_STOCK_TRANSFERS.settings.view}
        toolbarActions={{ actions: addAction }}
        emptyStateConfig={{
          icon: Truck,
          title: 'No state thresholds',
          description: 'Every state uses the default threshold. Add one for a state whose threshold differs.',
          action: addAction,
        }}
      />

      <Dialog
        handle={addDialog}
        icon={Truck}
        title="Add Threshold"
        description="A state's own e-way bill threshold, in place of the default."
        content={(close) => <AddEWayBillThresholdDialog onSuccess={close} onCancel={close} />}
      />
    </div>
  );
};
