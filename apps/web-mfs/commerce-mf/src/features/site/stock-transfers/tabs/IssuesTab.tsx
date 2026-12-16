import { SITE_STOCK_TRANSFERS } from '@vritti/commerce-permissions/stock-transfers';
import { useFeaturePaths } from '@vritti/platform-ui';
import type { RowAction } from '@vritti/quantum-ui/DataTable';
import { Eye, FileText, Printer } from 'lucide-react';
import type React from 'react';
import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { StockTransferIssuesTable } from '@/components/stock-transfers/StockTransferIssuesTable';
import { useDownloadStockTransferDeliveryNotePdf } from '@/hooks/site/stock-transfers';
import { StockTransferDocumentTypeValues, type StockTransferIssueRow } from '@/schemas/stock-transfers';
import { salesInvoicePath } from '@/utils/featurePaths';
import { openPdf } from '@/utils/openPdf';
import { binding } from '../binding';
import { StockTransferIssueDetails } from '../components/StockTransferIssueDetails';

// The issues made against the transfer; one opens with its batches, a delivery note prints from here and a tax
// invoice opens on its own page
export const IssuesTab: React.FC<{ transferId: string }> = ({ transferId }) => {
  const navigate = useNavigate();
  const featurePaths = useFeaturePaths();
  const downloadDeliveryNoteMutation = useDownloadStockTransferDeliveryNotePdf({ onSuccess: openPdf });

  const rowActions = useCallback(
    (issue: StockTransferIssueRow): RowAction[] => {
      const invoicePath = issue.salesInvoice
        ? salesInvoicePath(featurePaths, { id: issue.salesInvoice.id, invoiceNumber: issue.salesInvoice.invoiceNumber })
        : undefined;
      return [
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
          id: 'delivery-note',
          icon: Printer,
          label: 'Download Delivery Note',
          permission: SITE_STOCK_TRANSFERS.view,
          hidden: issue.documentType !== StockTransferDocumentTypeValues.DELIVERY_NOTE,
          onClick: () => downloadDeliveryNoteMutation.mutate(issue.id),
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
      ];
    },
    [featurePaths, navigate, downloadDeliveryNoteMutation.mutate],
  );

  return <StockTransferIssuesTable binding={binding} transferId={transferId} rowActions={rowActions} />;
};
