import { SITE_STOCK_TRANSFERS } from '@vritti/commerce-permissions/stock-transfers';
import { useFeaturePaths } from '@vritti/platform-ui';
import type { RowAction } from '@vritti/quantum-ui/DataTable';
import { Eye, FileText, Printer, Undo2 } from 'lucide-react';
import type React from 'react';
import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { StockTransferIssuesTable } from '@/components/stock-transfers/StockTransferIssuesTable';
import { useDownloadStockTransferDeliveryNotePdf } from '@/hooks/site/stock-transfers';
import {
  type StockTransferDetail,
  StockTransferDocumentTypeValues,
  type StockTransferIssueRow,
  StockTransferStatusValues,
} from '@/schemas/stock-transfers';
import { salesInvoicePath } from '@/utils/featurePaths';
import { openPdf } from '@/utils/openPdf';
import { binding } from '../binding';
import { StockTransferIssueDetails } from '../components/StockTransferIssueDetails';
import { ReverseStockTransferIssueDialog } from '../forms/ReverseStockTransferIssueDialog';

// Why the supplying site can't take an issue back, or nothing when it can
function reverseBlocker(transfer: StockTransferDetail, issue: StockTransferIssueRow): string | undefined {
  if (issue.reversal) return 'This issue is already reversed.';
  if (transfer.status !== StockTransferStatusValues.REQUESTED) return 'Only an open transfer’s issues can be reversed.';
  return undefined;
}

interface IssuesTabProps {
  transfer: StockTransferDetail;
  receiving: boolean;
}

// The issues made against the transfer; one opens with its batches, a delivery note prints from here, a tax invoice
// opens on its own page, and the supplying site takes back an issue nothing of which has arrived
export const IssuesTab: React.FC<IssuesTabProps> = ({ transfer, receiving }) => {
  const navigate = useNavigate();
  const featurePaths = useFeaturePaths();
  const downloadDeliveryNoteMutation = useDownloadStockTransferDeliveryNotePdf({ onSuccess: openPdf });

  const rowActions = useCallback(
    (issue: StockTransferIssueRow): RowAction[] => {
      const blocker = reverseBlocker(transfer, issue);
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
        {
          id: 'reverse',
          icon: Undo2,
          label: 'Reverse Issue',
          variant: 'destructive',
          permission: SITE_STOCK_TRANSFERS.issue,
          hidden: receiving,
          disabled: blocker !== undefined,
          disabledTip: blocker,
          dialog: {
            title: `Reverse ${issue.issueNumber}`,
            description:
              issue.documentType === StockTransferDocumentTypeValues.TAX_INVOICE
                ? 'The stock returns to the batches it was picked from, and its tax invoice is credited in full. Only while nothing of it has arrived.'
                : 'The stock returns to the batches it was picked from. Only while nothing of it has arrived.',
            content: (close) => (
              <ReverseStockTransferIssueDialog
                transferId={transfer.id}
                issue={issue}
                onSuccess={close}
                onCancel={close}
              />
            ),
          },
        },
      ];
    },
    [featurePaths, navigate, downloadDeliveryNoteMutation.mutate, receiving, transfer],
  );

  return <StockTransferIssuesTable binding={binding} transferId={transfer.id} rowActions={rowActions} />;
};
