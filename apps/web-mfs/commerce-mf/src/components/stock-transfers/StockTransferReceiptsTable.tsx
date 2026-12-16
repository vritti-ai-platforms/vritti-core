import { useQueryClient } from '@tanstack/react-query';
import {
  type ColumnDef,
  DataTable,
  DateCell,
  DateTimeCell,
  NumberCell,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { PackageCheck } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import type { StockTransferReceiptRow } from '@/schemas/stock-transfers';
import type { StockTransferTablesBinding } from './bindings';

interface StockTransferReceiptsTableProps {
  binding: StockTransferTablesBinding;
  transferId: string;
}

// The receipts the receiving site made against the transfer
export const StockTransferReceiptsTable: React.FC<StockTransferReceiptsTableProps> = ({ binding, transferId }) => {
  const queryClient = useQueryClient();
  const receiptsTableQuery = binding.useReceiptsTable(transferId);

  const columns = useMemo<ColumnDef<StockTransferReceiptRow>[]>(
    () => [
      {
        accessorKey: 'receiptNumber',
        header: 'Receipt',
        cell: ({ row }) => <StringCell value={row.original.receiptNumber} mono />,
        enableSorting: true,
      },
      {
        accessorKey: 'receiptDate',
        header: 'Date',
        cell: ({ row }) => <DateCell value={row.original.receiptDate} />,
        enableSorting: true,
      },
      {
        accessorKey: 'lineCount',
        header: 'Batches',
        cell: ({ row }) => <NumberCell value={row.original.lineCount} />,
      },
      {
        accessorKey: 'createdAt',
        header: 'Recorded',
        cell: ({ row }) => <DateTimeCell value={row.original.createdAt} />,
        meta: { grow: true },
      },
    ],
    [],
  );

  const receiptsTable = useDataTable({
    columns,
    query: receiptsTableQuery,
    slug: binding.tableSlug('receipts'),
    label: 'receipt',
    enableRowSelection: false,
    enableSorting: true,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: binding.tableKeys.receipts(transferId) }),
  });

  return (
    <DataTable
      table={receiptsTable}
      mode="tab"
      permission={binding.viewPermission}
      emptyStateConfig={{
        icon: PackageCheck,
        title: 'Nothing received yet',
        description: 'Receipts appear here once the receiving site puts away what arrived.',
      }}
    />
  );
};
