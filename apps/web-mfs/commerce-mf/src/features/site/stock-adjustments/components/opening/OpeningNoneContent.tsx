import { useQueryClient } from '@tanstack/react-query';
import { SITE_STOCK_ADJUSTMENTS } from '@vritti/commerce-permissions/stock-adjustments';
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
import { useDialog } from '@vritti/quantum-ui/hooks';
import { ClipboardList, ClipboardMinus, Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import {
  STOCK_ADJUSTMENT_LINES_TABLE_KEY,
  useRemoveStockAdjustmentLine,
  useStockAdjustmentLinesTable,
} from '@/hooks/site/stock-adjustments';
import type { StockAdjustmentData, StockAdjustmentLineData } from '@/schemas/stock-adjustments';
import { UomFilter } from '@/selectors/uom';
import { AddOpeningLineForm } from '../../forms/opening/AddOpeningLineForm';
import { EditOpeningLineForm } from '../../forms/opening/EditOpeningLineForm';

interface OpeningNoneContentProps {
  adjustment: StockAdjustmentData;
  isDraft: boolean;
}

export const OpeningNoneContent = ({ adjustment, isDraft }: OpeningNoneContentProps) => {
  const queryClient = useQueryClient();
  const addLineDialog = useDialog();

  const stockAdjustmentLinesTableQuery = useStockAdjustmentLinesTable(adjustment.id);
  const removeLineMutation = useRemoveStockAdjustmentLine(adjustment.id);

  const columns = useMemo<ColumnDef<StockAdjustmentLineData>[]>(
    () => [
      {
        accessorKey: 'locationName',
        header: 'Location',
        cell: ({ row }) => <StringCell value={row.original.locationName} />,
        enableSorting: true,
      },
      {
        accessorKey: 'locationPath',
        header: 'Path',
        cell: ({ row }) => <span className="text-xs text-muted-foreground">{row.original.locationPath ?? '—'}</span>,
        enableSorting: false,
      },
      {
        accessorKey: 'uomQty',
        header: 'Quantity',
        cell: ({ row }) => (
          <span className="font-mono">
            <NumberCell value={row.original.uomQty} /> {row.original.uomSymbol}
          </span>
        ),
        enableSorting: true,
      },
      ...(isDraft
        ? [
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
                      permission: SITE_STOCK_ADJUSTMENTS.edit,
                      dialog: {
                        title: 'Edit Line',
                        description: 'Update the storage location or quantity for this line.',
                        content: (close) => (
                          <EditOpeningLineForm
                            adjustmentId={adjustment.id}
                            inventoryItemId={adjustment.inventoryItemId}
                            line={row.original}
                            tracking="QUANTITY"
                            onSuccess={close}
                            onCancel={close}
                          />
                        ),
                      },
                    },
                    {
                      id: 'delete',
                      icon: Trash2,
                      label: 'Remove',
                      permission: SITE_STOCK_ADJUSTMENTS.edit,
                      variant: 'destructive',
                      confirm: {
                        title: 'Remove this line?',
                        description: 'This line will be removed.',
                        confirmLabel: 'Remove',
                        variant: 'destructive',
                      },
                      onClick: () => removeLineMutation.mutateAsync(row.original.id),
                    },
                  ]}
                />
              ),
              enableSorting: false,
              enableHiding: false,
            } satisfies ColumnDef<StockAdjustmentLineData>,
          ]
        : []),
    ],
    [adjustment.id, isDraft, adjustment.inventoryItemId, removeLineMutation.mutateAsync],
  );

  const stockAdjustmentLinesTable = useDataTable({
    columns,
    query: stockAdjustmentLinesTableQuery,
    slug: `stock-adjustment-${adjustment.id}-lines`,
    label: 'line',
    enableRowSelection: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: STOCK_ADJUSTMENT_LINES_TABLE_KEY(adjustment.id) }),
  });

  return (
    <>
      <DataTable
        table={stockAdjustmentLinesTable}
        permission={SITE_STOCK_ADJUSTMENTS.view}
        mode="compact"
        searchConfig={{ columns: [{ id: 'locationName', label: 'Location' }], searchAll: true }}
        filters={[<UomFilter key="uomId" inventoryItemId={adjustment.inventoryItemId} />]}
        toolbarActions={
          isDraft
            ? {
                actions: (
                  <Button
                    permission={SITE_STOCK_ADJUSTMENTS.edit}
                    shortcut="n"
                    size="sm"
                    startAdornment={<Plus className="size-4" />}
                    onClick={addLineDialog.open}
                  >
                    Add Line
                  </Button>
                ),
              }
            : undefined
        }
        emptyStateConfig={{
          icon: ClipboardList,
          title: 'No lines yet',
          description: 'Distribute opening stock across locations.',
          action: isDraft ? (
            <Button
              permission={SITE_STOCK_ADJUSTMENTS.edit}
              startAdornment={<Plus className="size-4" />}
              onClick={addLineDialog.open}
            >
              Add Line
            </Button>
          ) : undefined,
        }}
      />

      <Dialog
        handle={addLineDialog}
        icon={ClipboardMinus}
        title="Add Line"
        description="Distribute opening stock across a storage location."
        content={(close) => (
          <AddOpeningLineForm
            adjustmentId={adjustment.id}
            inventoryItemId={adjustment.inventoryItemId}
            primaryUomId={adjustment.inventoryItemUomId}
            stockAdjustmentLotId={null}
            tracking="QUANTITY"
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
    </>
  );
};
