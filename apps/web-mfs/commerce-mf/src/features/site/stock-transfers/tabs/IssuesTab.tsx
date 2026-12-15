import { useQueryClient } from '@tanstack/react-query';
import { SITE_STOCK_TRANSFERS } from '@vritti/commerce-permissions/stock-transfers';
import { useFeaturePaths } from '@vritti/platform-ui';
import { Badge } from '@vritti/quantum-ui/Badge';
import {
  type ColumnDef,
  CurrencyCell,
  DataTable,
  DateCell,
  NumberCell,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Eye, FileText, Printer, Truck } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  STOCK_TRANSFER_ISSUES_TABLE_KEY,
  useDownloadStockTransferChallanPdf,
  useStockTransferIssuesTable,
} from '@/hooks/site/stock-transfers';
import {
  StockTransferDocumentTypeValues,
  type StockTransferIssueRow,
  stockTransferDocumentTypeConfig,
} from '@/schemas/stock-transfers';
import { salesInvoicePath } from '@/utils/featurePaths';
import { openPdf } from '@/utils/openPdf';
import { StockTransferIssueDetails } from '../components/StockTransferIssueDetails';

// The issues made against the transfer: when, under which document, at what value, with the e-way bill; a delivery
// challan prints from here and a tax invoice opens on its own page
export const IssuesTab: React.FC<{ transferId: string }> = ({ transferId }) => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const featurePaths = useFeaturePaths();
  const issuesTableQuery = useStockTransferIssuesTable(transferId);
  const downloadChallanMutation = useDownloadStockTransferChallanPdf({ onSuccess: openPdf });

  const columns = useMemo<ColumnDef<StockTransferIssueRow>[]>(
    () => [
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
          return <Badge variant={variant}>{label}</Badge>;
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
        accessorKey: 'eWayBillNumber',
        header: 'E-Way Bill',
        cell: ({ row }) => <StringCell value={row.original.eWayBillNumber} mono />,
      },
      {
        accessorKey: 'lineCount',
        header: 'Batches',
        cell: ({ row }) => <NumberCell value={row.original.lineCount} />,
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          const issue = row.original;
          const invoicePath = issue.salesInvoice
            ? salesInvoicePath(featurePaths, {
                id: issue.salesInvoice.id,
                invoiceNumber: issue.salesInvoice.invoiceNumber,
              })
            : undefined;
          return (
            <RowActions
              actions={[
                {
                  id: 'view',
                  icon: Eye,
                  label: 'View',
                  permission: SITE_STOCK_TRANSFERS.view,
                  dialog: {
                    title: `Issue ${issue.issueNumber}`,
                    description: 'The batches that left the supplying site on this issue.',
                    className: 'sm:max-w-3xl',
                    content: () => <StockTransferIssueDetails issueId={issue.id} />,
                  },
                },
                {
                  id: 'challan',
                  icon: Printer,
                  label: 'Download Challan',
                  permission: SITE_STOCK_TRANSFERS.view,
                  hidden: issue.documentType !== StockTransferDocumentTypeValues.DELIVERY_CHALLAN,
                  onClick: () => downloadChallanMutation.mutate(issue.id),
                },
                {
                  id: 'invoice',
                  icon: FileText,
                  label: 'View Invoice',
                  hidden: issue.documentType !== StockTransferDocumentTypeValues.TAX_INVOICE,
                  disabled: !invoicePath,
                  disabledTip: "You can't open sales invoices at this site.",
                  onClick: () => invoicePath && navigate(invoicePath),
                },
              ]}
            />
          );
        },
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [featurePaths, navigate, downloadChallanMutation.mutate],
  );

  const issuesTable = useDataTable({
    columns,
    query: issuesTableQuery,
    slug: 'commerce-site-stock-transfer-issues',
    label: 'issue',
    enableRowSelection: false,
    enableSorting: true,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: STOCK_TRANSFER_ISSUES_TABLE_KEY(transferId) }),
  });

  return (
    <DataTable
      table={issuesTable}
      mode="tab"
      permission={SITE_STOCK_TRANSFERS.view}
      emptyStateConfig={{
        icon: Truck,
        title: 'Nothing issued yet',
        description: 'Issues appear here once the supplying site sends stock.',
      }}
    />
  );
};
