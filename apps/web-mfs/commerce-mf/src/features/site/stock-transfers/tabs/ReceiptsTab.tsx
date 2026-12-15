import { useQueryClient } from '@tanstack/react-query';
import { SITE_STOCK_TRANSFERS } from '@vritti/commerce-permissions/stock-transfers';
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
import { STOCK_TRANSFER_RECEIPTS_TABLE_KEY, useStockTransferReceiptsTable } from '@/hooks/site/stock-transfers';
import type { StockTransferReceiptRow } from '@/schemas/stock-transfers';

// The receipts the receiving site made against the transfer
export const ReceiptsTab: React.FC<{ transferId: string }> = ({ transferId }) => {
  const queryClient = useQueryClient();
  const receiptsTableQuery = useStockTransferReceiptsTable(transferId);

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
    slug: 'commerce-site-stock-transfer-receipts',
    label: 'receipt',
    enableRowSelection: false,
    enableSorting: true,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: STOCK_TRANSFER_RECEIPTS_TABLE_KEY(transferId) }),
  });

  return (
    <DataTable
      table={receiptsTable}
      mode="tab"
      permission={SITE_STOCK_TRANSFERS.view}
      emptyStateConfig={{
        icon: PackageCheck,
        title: 'Nothing received yet',
        description: 'Receipts appear here once the receiving site puts away what arrived.',
      }}
    />
  );
};
