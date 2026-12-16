import { useQueryClient } from '@tanstack/react-query';
import { Badge } from '@vritti/quantum-ui/Badge';
import {
  type ColumnDef,
  CurrencyCell,
  DataTable,
  DateCell,
  NumberCell,
  type RowAction,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Tooltip } from '@vritti/quantum-ui/Tooltip';
import { Truck } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { type StockTransferIssueRow, stockTransferDocumentTypeConfig } from '@/schemas/stock-transfers';
import type { StockTransferTablesBinding } from './bindings';

interface StockTransferIssuesTableProps {
  binding: StockTransferTablesBinding;
  transferId: string;
  // What the workspace may do with one issue; no actions column without it
  rowActions?: (issue: StockTransferIssueRow) => RowAction[];
}

// The issues made against the transfer: when, under which document, at what value, with the transport document
export const StockTransferIssuesTable: React.FC<StockTransferIssuesTableProps> = ({
  binding,
  transferId,
  rowActions,
}) => {
  const queryClient = useQueryClient();
  const issuesTableQuery = binding.useIssuesTable(transferId);

  const columns = useMemo<ColumnDef<StockTransferIssueRow>[]>(() => {
    const columns: ColumnDef<StockTransferIssueRow>[] = [
      {
        accessorKey: 'issueNumber',
        header: 'Issue',
        cell: ({ row }) => <StringCell value={row.original.issueNumber} mono />,
        enableSorting: true,
      },
      {
        accessorKey: 'issueDate',
        header: 'Date',
        cell: ({ row }) => <DateCell value={row.original.issueDate} />,
        enableSorting: true,
      },
      {
        accessorKey: 'documentType',
        header: 'Document',
        cell: ({ row }) => {
          const { label, variant } = stockTransferDocumentTypeConfig[row.original.documentType];
          return (
            <div className="flex flex-wrap items-center justify-center gap-1">
              <Badge variant={variant}>{label}</Badge>
              {row.original.reversal && (
                <Tooltip content={row.original.reversal.reason}>
                  <Badge variant="destructive">Reversed</Badge>
                </Tooltip>
              )}
            </div>
          );
        },
      },
      {
        id: 'salesInvoice',
        header: 'Invoice',
        cell: ({ row }) => <StringCell value={row.original.salesInvoice?.invoiceNumber} mono />,
      },
      {
        accessorKey: 'valueAtCost',
        header: 'Value at Cost',
        cell: ({ row }) => <CurrencyCell value={row.original.valueAtCost} />,
      },
      {
        accessorKey: 'transportDocumentNumber',
        header: 'Transport Document',
        cell: ({ row }) => <StringCell value={row.original.transportDocumentNumber} mono />,
      },
      {
        accessorKey: 'lineCount',
        header: 'Batches',
        cell: ({ row }) => <NumberCell value={row.original.lineCount} />,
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
  }, [rowActions]);

  const issuesTable = useDataTable({
    columns,
    query: issuesTableQuery,
    slug: binding.tableSlug('issues'),
    label: 'issue',
    enableRowSelection: false,
    enableSorting: true,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: binding.tableKeys.issues(transferId) }),
  });

  return (
    <DataTable
      table={issuesTable}
      mode="tab"
      permission={binding.viewPermission}
      emptyStateConfig={{
        icon: Truck,
        title: 'Nothing issued yet',
        description: 'Issues appear here once the supplying site sends stock.',
      }}
    />
  );
};
