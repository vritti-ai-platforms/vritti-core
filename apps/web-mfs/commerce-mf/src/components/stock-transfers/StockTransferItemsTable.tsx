import { useQueryClient } from '@tanstack/react-query';
import {
  type ColumnDef,
  DataTable,
  DateCell,
  type RowAction,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { Typography } from '@vritti/quantum-ui/Typography';
import { Package } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import type { StockTransferItemRow } from '@/schemas/stock-transfers';
import type { StockTransferTablesBinding } from './bindings';

interface StockTransferItemsTableProps {
  binding: StockTransferTablesBinding;
  transferId: string;
  // What the workspace may do with one item; no actions column without it
  rowActions?: (item: StockTransferItemRow) => RowAction[];
  toolbarAction?: React.ReactNode;
  emptyDescription: string;
}

// The items asked for, in their own unit and in stock units with what was issued, is in transit, received, written off,
// cancelled and still to issue
export const StockTransferItemsTable: React.FC<StockTransferItemsTableProps> = ({
  binding,
  transferId,
  rowActions,
  toolbarAction,
  emptyDescription,
}) => {
  const queryClient = useQueryClient();
  const fmt = useFormatters();
  const itemsTableQuery = binding.useItemsTable(transferId);

  const columns = useMemo<ColumnDef<StockTransferItemRow>[]>(() => {
    // A stock quantity with the item's stock unit
    const stockQty = (row: StockTransferItemRow, qty: number) => (
      <span className="font-mono tabular-nums">{`${fmt.number(qty).primary} ${row.stockUomSymbol}`}</span>
    );
    const columns: ColumnDef<StockTransferItemRow>[] = [
      {
        accessorKey: 'inventoryItemName',
        header: 'Item',
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span>{row.original.inventoryItemName}</span>
            <StringCell value={row.original.sku} mono className="text-xs text-muted-foreground" />
          </div>
        ),
        meta: { grow: true },
        enableSorting: true,
      },
      {
        accessorKey: 'unitQty',
        header: 'Asked For',
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-mono tabular-nums">{`${fmt.number(row.original.unitQty).primary} ${row.original.uomSymbol}`}</span>
            {row.original.uomSymbol !== row.original.stockUomSymbol && (
              <Typography variant="caption" intent="muted">
                {`${fmt.number(row.original.stockQty).primary} ${row.original.stockUomSymbol}`}
              </Typography>
            )}
          </div>
        ),
      },
      { id: 'issuedQty', header: 'Issued', cell: ({ row }) => stockQty(row.original, row.original.issuedQty) },
      {
        id: 'inTransitQty',
        header: 'In Transit',
        cell: ({ row }) => stockQty(row.original, row.original.inTransitQty),
      },
      { id: 'receivedQty', header: 'Received', cell: ({ row }) => stockQty(row.original, row.original.receivedQty) },
      {
        id: 'writtenOffQty',
        header: 'Written Off',
        cell: ({ row }) => stockQty(row.original, row.original.writtenOffQty),
      },
      { id: 'cancelledQty', header: 'Cancelled', cell: ({ row }) => stockQty(row.original, row.original.cancelledQty) },
      { id: 'remainingQty', header: 'To Issue', cell: ({ row }) => stockQty(row.original, row.original.remainingQty) },
      {
        accessorKey: 'neededBy',
        header: 'Needed By',
        cell: ({ row }) => <DateCell value={row.original.neededBy} />,
        enableSorting: true,
      },
      {
        accessorKey: 'cancelReason',
        header: 'Cancel Reason',
        cell: ({ row }) => <StringCell value={row.original.cancelReason} />,
      },
    ];
    if (!rowActions) return columns;
    return [
      ...columns,
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => <RowActions actions={rowActions(row.original)} />,
        enableSorting: false,
        enableHiding: false,
      },
    ];
  }, [fmt, rowActions]);

  const itemsTable = useDataTable({
    columns,
    query: itemsTableQuery,
    slug: binding.tableSlug('items'),
    label: 'item',
    enableRowSelection: false,
    enableSorting: true,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: binding.tableKeys.items(transferId) }),
  });

  return (
    <DataTable
      table={itemsTable}
      mode="tab"
      permission={binding.viewPermission}
      toolbarActions={toolbarAction ? { actions: toolbarAction } : undefined}
      emptyStateConfig={{ icon: Package, title: 'No items', description: emptyDescription, action: toolbarAction }}
    />
  );
};
