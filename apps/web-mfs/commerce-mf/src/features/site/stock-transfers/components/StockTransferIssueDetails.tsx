import { useFeaturePaths } from '@vritti/platform-ui';
import { Badge } from '@vritti/quantum-ui/Badge';
import {
  type ColumnDef,
  CurrencyCell,
  DataTable,
  DateCell,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { Skeleton } from '@vritti/quantum-ui/Skeleton';
import { Typography } from '@vritti/quantum-ui/Typography';
import type React from 'react';
import { Suspense, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useStockTransferIssue } from '@/hooks/site/stock-transfers';
import { type StockTransferIssueLine, stockTransferDocumentTypeConfig } from '@/schemas/stock-transfers';
import { salesInvoicePath } from '@/utils/featurePaths';

// An issue's document, value and transport document, and the batches it sent
const IssueDetails: React.FC<{ issueId: string }> = ({ issueId }) => {
  const fmt = useFormatters();
  const featurePaths = useFeaturePaths();
  const { data: issue } = useStockTransferIssue(issueId);
  const document = stockTransferDocumentTypeConfig[issue.documentType];
  const invoicePath = issue.salesInvoice
    ? salesInvoicePath(featurePaths, { id: issue.salesInvoice.id, invoiceNumber: issue.salesInvoice.invoiceNumber })
    : undefined;

  const columns = useMemo<ColumnDef<StockTransferIssueLine>[]>(
    () => [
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
      },
      {
        accessorKey: 'locationName',
        header: 'From Location',
        cell: ({ row }) => <StringCell value={row.original.locationName} />,
      },
      {
        accessorKey: 'lotNumber',
        header: 'Batch',
        cell: ({ row }) => <StringCell value={row.original.lotNumber} mono />,
      },
      { accessorKey: 'expiryDate', header: 'Expiry', cell: ({ row }) => <DateCell value={row.original.expiryDate} /> },
      {
        accessorKey: 'stockQty',
        header: 'Quantity',
        cell: ({ row }) => (
          <span className="font-mono tabular-nums">{`${fmt.number(row.original.stockQty).primary} ${row.original.stockUomSymbol}`}</span>
        ),
      },
      {
        accessorKey: 'unitCost',
        header: 'Unit Cost',
        cell: ({ row }) => <CurrencyCell value={row.original.unitCost} />,
      },
    ],
    [fmt],
  );

  const linesTable = useDataTable({
    columns,
    slug: 'commerce-site-stock-transfer-issue-lines',
    label: 'batch',
    query: { data: { result: issue.lines, count: issue.lines.length }, isLoading: false },
    enableRowSelection: false,
    enableSorting: false,
  });

  return (
    <div className="flex flex-col gap-4">
      {issue.reversal && (
        <div className="flex flex-col gap-3 rounded-lg border border-destructive/40 p-3">
          <Typography variant="overline" intent="muted">
            Reversed
          </Typography>
          <div className="grid grid-cols-3 gap-4">
            <DetailField label="Reversed" type="dateTime" value={issue.reversal.reversedAt} />
            <DetailField label="Reason" type="string" value={issue.reversal.reason} />
          </div>
        </div>
      )}
      <div className="grid grid-cols-3 gap-4">
        <DetailField label="Issue Date" type="date" value={issue.issueDate} />
        <DetailField
          label="Document"
          type="string"
          value={<Badge variant={document.variant}>{document.label}</Badge>}
        />
        <DetailField label="Value at Cost" type="currency" value={issue.valueAtCost} />
        <DetailField label="From" type="string" value={issue.supplyingSite.name} />
        <DetailField label="Sender Address" type="address" value={issue.senderAddress} />
        <DetailField label="Posted" type="dateTime" value={issue.postedAt} />
        <DetailField label="To" type="string" value={issue.receivingSite.name} />
        <DetailField label="Receiver Address" type="address" value={issue.receiverAddress} />
        {issue.salesInvoice && (
          <DetailField
            label="Sales Invoice"
            type="string"
            mono
            value={
              invoicePath ? (
                <Link to={invoicePath} className="text-primary hover:underline">
                  {issue.salesInvoice.invoiceNumber}
                </Link>
              ) : (
                issue.salesInvoice.invoiceNumber
              )
            }
          />
        )}
      </div>
      {issue.transportDocument && (
        <div className="flex flex-col gap-3 rounded-lg border p-3">
          <Typography variant="overline" intent="muted">
            {issue.transportDocument.name}
          </Typography>
          <div className="grid grid-cols-3 gap-4">
            <DetailField label="Number" type="string" value={issue.transportDocument.number} mono />
            <DetailField label="Date" type="date" value={issue.transportDocument.date} />
            <DetailField label="Valid Until" type="date" value={issue.transportDocument.validUntil} />
            <DetailField label="Vehicle" type="string" value={issue.transportDocument.vehicleNumber} mono />
            <DetailField label="Transporter" type="string" value={issue.transportDocument.transporterName} />
            <DetailField label="Transporter ID" type="string" value={issue.transportDocument.transporterId} mono />
            <DetailField label="Distance (km)" type="number" value={issue.transportDocument.distanceKm} />
          </div>
        </div>
      )}
      <DataTable table={linesTable} mode="compact" />
    </div>
  );
};

// Loads an issue in a dialog
export const StockTransferIssueDetails: React.FC<{ issueId: string }> = ({ issueId }) => (
  <Suspense
    fallback={
      <div className="flex flex-col gap-3">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    }
  >
    <IssueDetails issueId={issueId} />
  </Suspense>
);
