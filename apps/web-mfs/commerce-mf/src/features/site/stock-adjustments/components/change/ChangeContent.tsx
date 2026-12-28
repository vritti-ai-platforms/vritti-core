import { useQueryClient } from '@tanstack/react-query';
import { SITE_STOCK_ADJUSTMENTS } from '@vritti/commerce-permissions/stock-adjustments';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, DataTable, NumberCell, RowActions, useDataTable } from '@vritti/quantum-ui/DataTable';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { ClipboardList, Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import { useBatchUnit } from '@/components/inventory-items/useBatchUnit';
import {
  STOCK_ADJUSTMENT_LINES_TABLE_KEY,
  useRemoveStockAdjustmentLine,
  useStockAdjustmentLinesTable,
} from '@/hooks/site/stock-adjustments';
import { piecesText } from '@/schemas/batch-size';
import type { InventoryTracking, StockAdjustmentData, StockAdjustmentLineData } from '@/schemas/stock-adjustments';
import { UomFilter } from '@/selectors/uom';
import { AddChangeLineDialog } from '../../forms/change/AddChangeLineDialog';
import { EditChangeLineForm } from '../../forms/change/EditChangeLineDialog';
import { LineQuantity } from '../LineQuantity';

interface ChangeContentProps {
  adjustment: StockAdjustmentData;
  isDraft: boolean;
  tracking: Extract<InventoryTracking, 'QUANTITY' | 'LOT'>;
}

export const ChangeContent = ({ adjustment, isDraft, tracking }: ChangeContentProps) => {
  const queryClient = useQueryClient();
  const addLineDialog = useDialog();

  const batchUnit = useBatchUnit(adjustment.inventoryItemId);
  const uomSymbol = adjustment.inventoryItemUomSymbol;

  const stockAdjustmentLinesTableQuery = useStockAdjustmentLinesTable(adjustment.id);
  const removeLineMutation = useRemoveStockAdjustmentLine(adjustment.id);

  const columns = useMemo<ColumnDef<StockAdjustmentLineData>[]>(
    () => [
      {
        id: 'quant',
        header: 'Quant (Lot @ Location)',
        cell: ({ row }) => {
          const lot = row.original.quantLotNumber ? `${row.original.quantLotNumber} @ ` : '';
          return `${lot}${row.original.quantLocationName ?? '—'}`;
        },
        enableSorting: false,
      },
      {
        id: 'available',
        header: 'Available',
        cell: ({ row }) => (
          <span className="font-mono text-muted-foreground">
            {row.original.quantAvailableQuantity != null ? (
              <NumberCell value={row.original.quantAvailableQuantity} />
            ) : (
              '—'
            )}{' '}
            {uomSymbol}
            {row.original.quantPackQty !== null &&
              batchUnit &&
              ` · ${piecesText(row.original.quantPackQty, batchUnit.symbol)}`}
          </span>
        ),
        enableSorting: false,
      },
      {
        accessorKey: 'uomQty',
        header: 'Quantity',
        cell: ({ row }) => <LineQuantity inventoryItemId={adjustment.inventoryItemId} line={row.original} />,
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
                        description: 'Update the quantity for this line.',
                        content: (close) => (
                          <EditChangeLineForm
                            adjustmentId={adjustment.id}
                            inventoryItemId={adjustment.inventoryItemId}
                            line={row.original}
                            tracking={tracking}
                            adjustmentType={adjustment.type}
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
    [isDraft, uomSymbol, batchUnit, adjustment, tracking, removeLineMutation.mutateAsync],
  );

  const stockAdjustmentLinesTable = useDataTable({
    columns,
    query: stockAdjustmentLinesTableQuery,
    slug: `stock-adjustment-${adjustment.id}-change-lines`,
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
        searchConfig={{
          columns: [
            { id: 'quant', label: 'Quant' },
            { id: 'quantLocationName', label: 'Location' },
          ],
          searchAll: true,
        }}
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
          description: 'Pick a quant to start.',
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

      <AddChangeLineDialog
        adjustmentId={adjustment.id}
        inventoryItemId={adjustment.inventoryItemId}
        primaryUomId={adjustment.inventoryItemUomId}
        tracking={tracking}
        adjustmentType={adjustment.type}
        handle={addLineDialog}
      />
    </>
  );
};
