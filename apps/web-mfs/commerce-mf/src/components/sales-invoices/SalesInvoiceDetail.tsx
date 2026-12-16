import type { Address } from '@vritti/quantum-ui/address';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@vritti/quantum-ui/Card';
import {
  type ColumnDef,
  CurrencyCell,
  DataTable,
  DateCell,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import { buildSlug } from '@vritti/quantum-ui/slug';
import { Typography } from '@vritti/quantum-ui/Typography';
import { Eye, FileText, Printer } from 'lucide-react';
import type React from 'react';
import { useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  formatPlaceOfSupply,
  type SalesCreditNoteSummary,
  type SalesInvoiceDetail as SalesInvoiceDetailData,
  type SalesInvoiceLine,
  type SalesInvoiceSettlement,
  type SalesInvoiceTax,
  salesInvoiceDocumentTypeConfig,
  salesInvoiceSourceTypeConfig,
  settlementMethodConfig,
} from '@/schemas/sales-invoices';
import { openPdf } from '@/utils/openPdf';
import type { SalesInvoiceBinding } from './bindings';
import { SalesInvoicePaymentStatusBadge } from './SalesInvoicePaymentStatusBadge';

interface PartyCardProps {
  title: string;
  siteName: string;
  legalName: string;
  registrationNumber: string;
  address: Address | null;
}

// A party to the invoice as printed on it
const PartyCard: React.FC<PartyCardProps> = ({ title, siteName, legalName, registrationNumber, address }) => (
  <Card>
    <CardHeader>
      <CardTitle>{title}</CardTitle>
    </CardHeader>
    <CardContent>
      <div className="grid grid-cols-2 gap-6">
        <DetailField label="Legal Name" type="string" value={legalName} />
        <DetailField label="Site" type="string" value={siteName} />
        <DetailField label="Tax Reg. No." type="string" value={registrationNumber} mono />
        <DetailField label="Address" type="address" value={address} />
      </div>
    </CardContent>
  </Card>
);

// The components the invoice taxes in, in the order of its tax summary
function taxComponents(taxSummary: SalesInvoiceTax[]): { code: string; name: string }[] {
  const seen = new Map<string, string>();
  for (const tax of taxSummary) if (!seen.has(tax.componentCode)) seen.set(tax.componentCode, tax.componentName);
  return [...seen].map(([code, name]) => ({ code, name }));
}

interface SalesInvoiceDetailProps {
  binding: SalesInvoiceBinding;
  invoice: SalesInvoiceDetailData;
  // Header actions the workspace adds before the PDF: the source document, settling, the e-invoice reference
  actions?: React.ReactNode;
}

// A sales invoice or credit note as printed: seller and buyer with tax registration numbers and place of supply, its
// lines with commodity code and tax per component, the tax summary and totals; owed by another of our companies, when
// it falls due, what credit notes took back, what was settled and what is still owed
export const SalesInvoiceDetail: React.FC<SalesInvoiceDetailProps> = ({ binding, invoice, actions }) => {
  const fmt = useFormatters();
  const navigate = useNavigate();
  const downloadPdfMutation = binding.useDownloadPdf({ onSuccess: openPdf });
  const settlementsPermission = usePermission(binding.settlementsViewPermission ?? binding.viewPermission);
  const showSettlements = binding.settlementsViewPermission !== null && settlementsPermission.available;
  const document = salesInvoiceDocumentTypeConfig[invoice.documentType];
  const components = useMemo(() => taxComponents(invoice.taxSummary), [invoice.taxSummary]);
  const eInvoicePending = invoice.eInvoiceRequired && invoice.eInvoiceReference === null;
  const openInvoice = useCallback(
    (target: { id: string; invoiceNumber: string }) => navigate(`../${buildSlug(target.invoiceNumber, target.id)}`),
    [navigate],
  );

  const lineColumns = useMemo<ColumnDef<SalesInvoiceLine>[]>(
    () => [
      { accessorKey: 'lineNumber', header: '#', size: 50 },
      {
        accessorKey: 'itemName',
        header: 'Item',
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span>{row.original.itemName}</span>
            <StringCell value={row.original.itemSku} mono className="text-xs text-muted-foreground" />
          </div>
        ),
        meta: { grow: true },
      },
      {
        accessorKey: 'commodityCode',
        header: 'Code',
        cell: ({ row }) => <StringCell value={row.original.commodityCode} mono />,
      },
      {
        accessorKey: 'unitQty',
        header: 'Quantity',
        cell: ({ row }) => (
          <span className="font-mono tabular-nums">{`${fmt.number(row.original.unitQty).primary} ${row.original.uomSymbol}`}</span>
        ),
      },
      { accessorKey: 'unitPrice', header: 'Rate', cell: ({ row }) => <CurrencyCell value={row.original.unitPrice} /> },
      {
        accessorKey: 'taxableValue',
        header: 'Taxable Value',
        cell: ({ row }) => <CurrencyCell value={row.original.taxableValue} />,
      },
      ...components.map<ColumnDef<SalesInvoiceLine>>((component) => ({
        id: `tax-${component.code}`,
        header: component.name,
        cell: ({ row }) => {
          const tax = row.original.taxes.find((lineTax) => lineTax.componentCode === component.code);
          if (!tax) return <StringCell value={null} />;
          return (
            <div className="flex flex-col">
              <CurrencyCell value={tax.taxAmount} />
              <Typography variant="caption" intent="muted">
                {fmt.percent(tax.rate).primary}
              </Typography>
            </div>
          );
        },
      })),
      { accessorKey: 'lineTotal', header: 'Total', cell: ({ row }) => <CurrencyCell value={row.original.lineTotal} /> },
    ],
    [fmt, components],
  );

  const linesTable = useDataTable({
    columns: lineColumns,
    slug: `${binding.tableSlugPrefix}-sales-invoice-lines`,
    label: 'line',
    query: { data: { result: invoice.lines, count: invoice.lines.length }, isLoading: false },
    enableRowSelection: false,
    enableSorting: false,
  });

  const summaryColumns = useMemo<ColumnDef<SalesInvoiceTax>[]>(
    () => [
      { accessorKey: 'componentName', header: 'Tax', meta: { grow: true } },
      { accessorKey: 'rate', header: 'Rate', cell: ({ row }) => fmt.percent(row.original.rate).primary },
      {
        accessorKey: 'taxableValue',
        header: 'Taxable Value',
        cell: ({ row }) => <CurrencyCell value={row.original.taxableValue} />,
      },
      { accessorKey: 'taxAmount', header: 'Tax', cell: ({ row }) => <CurrencyCell value={row.original.taxAmount} /> },
    ],
    [fmt],
  );

  const summaryTable = useDataTable({
    columns: summaryColumns,
    slug: `${binding.tableSlugPrefix}-sales-invoice-tax-summary`,
    label: 'tax',
    query: { data: { result: invoice.taxSummary, count: invoice.taxSummary.length }, isLoading: false },
    enableRowSelection: false,
    enableSorting: false,
  });

  const creditNoteColumns = useMemo<ColumnDef<SalesCreditNoteSummary>[]>(
    () => [
      {
        accessorKey: 'invoiceNumber',
        header: 'Credit Note',
        cell: ({ row }) => <StringCell value={row.original.invoiceNumber} mono />,
      },
      { accessorKey: 'invoiceDate', header: 'Date', cell: ({ row }) => <DateCell value={row.original.invoiceDate} /> },
      {
        accessorKey: 'sourceType',
        header: 'Reason',
        cell: ({ row }) => salesInvoiceSourceTypeConfig[row.original.sourceType].label,
        meta: { grow: true },
      },
      {
        accessorKey: 'totalAmount',
        header: 'Credited',
        cell: ({ row }) => <CurrencyCell value={row.original.totalAmount} />,
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <RowActions
            actions={[
              {
                id: 'view',
                icon: Eye,
                label: 'View',
                permission: binding.viewPermission,
                onClick: () => openInvoice(row.original),
              },
            ]}
          />
        ),
      },
    ],
    [binding.viewPermission, openInvoice],
  );

  const creditNotesTable = useDataTable({
    columns: creditNoteColumns,
    slug: `${binding.tableSlugPrefix}-sales-invoice-credit-notes`,
    label: 'credit note',
    query: { data: { result: invoice.creditNotes, count: invoice.creditNotes.length }, isLoading: false },
    enableRowSelection: false,
    enableSorting: false,
  });

  const settlementColumns = useMemo<ColumnDef<SalesInvoiceSettlement>[]>(
    () => [
      { accessorKey: 'paymentDate', header: 'Date', cell: ({ row }) => <DateCell value={row.original.paymentDate} /> },
      { accessorKey: 'method', header: 'Method', cell: ({ row }) => settlementMethodConfig[row.original.method].label },
      {
        accessorKey: 'reference',
        header: 'Reference',
        cell: ({ row }) => <StringCell value={row.original.reference} mono />,
        meta: { grow: true },
      },
      { accessorKey: 'amount', header: 'Amount', cell: ({ row }) => <CurrencyCell value={row.original.amount} /> },
    ],
    [],
  );

  const settlementsTable = useDataTable({
    columns: settlementColumns,
    slug: `${binding.tableSlugPrefix}-sales-invoice-settlements`,
    label: 'settlement',
    query: { data: { result: invoice.settlements, count: invoice.settlements.length }, isLoading: false },
    enableRowSelection: false,
    enableSorting: false,
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={invoice.invoiceNumber}
        titleSlot={
          <div className="flex items-center gap-2">
            <Badge variant={document.variant}>{document.label}</Badge>
            {invoice.payment && <SalesInvoicePaymentStatusBadge status={invoice.payment.status} />}
            {eInvoicePending && <Badge variant="warning">E-invoice pending</Badge>}
          </div>
        }
        description={`${invoice.sellerSite.name} → ${invoice.buyerSite.name}`}
        actions={
          <div className="flex items-center gap-2">
            {invoice.correctsInvoice && (
              <Button
                size="sm"
                variant="outline"
                startAdornment={<FileText className="size-4" />}
                onClick={() => invoice.correctsInvoice && openInvoice(invoice.correctsInvoice)}
              >
                {`Invoice ${invoice.correctsInvoice.invoiceNumber}`}
              </Button>
            )}
            {actions}
            <Button
              size="sm"
              permission={binding.viewPermission}
              startAdornment={<Printer className="size-4" />}
              isLoading={downloadPdfMutation.isPending}
              onClick={() => downloadPdfMutation.mutate(invoice.id)}
            >
              Download PDF
            </Button>
          </div>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>{document.label}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-6">
            <DetailField label="Date" type="date" value={invoice.invoiceDate} />
            <DetailField
              label="Place of Supply"
              type="string"
              value={invoice.placeOfSupply ? formatPlaceOfSupply(invoice.placeOfSupply) : null}
            />
            <DetailField label="Raised" type="dateTime" value={invoice.createdAt} />
            {invoice.correctsInvoice && (
              <DetailField label="Against Invoice" type="string" value={invoice.correctsInvoice.invoiceNumber} mono />
            )}
            {invoice.correctsInvoice && (
              <DetailField
                label="Reason"
                type="string"
                value={salesInvoiceSourceTypeConfig[invoice.sourceType].label}
              />
            )}
            {invoice.eInvoiceRequired && (
              <>
                <DetailField label="E-Invoice Reference" type="string" value={invoice.eInvoiceReference} mono />
                <DetailField label="E-Invoice Ack. Number" type="string" value={invoice.eInvoiceAckNumber} mono />
                <DetailField label="E-Invoice Ack. Date" type="dateTime" value={invoice.eInvoiceAckDate} />
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {invoice.payment && (
        <Card>
          <CardHeader>
            <CardTitle>Payment</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-4 gap-6">
              <DetailField label="Payment Term" type="string" value={invoice.payment.paymentTerm.name} />
              <DetailField label="Due Date" type="date" value={invoice.payment.dueDate} />
              <DetailField label="Invoice Total" type="currency" value={invoice.totalAmount} />
              <DetailField label="Outstanding" type="currency" value={invoice.payment.outstanding} />
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-6">
        <PartyCard
          title="Seller"
          siteName={invoice.sellerSite.name}
          legalName={invoice.sellerLegalName}
          registrationNumber={invoice.sellerRegistrationNumber}
          address={invoice.sellerAddress}
        />
        <PartyCard
          title="Buyer"
          siteName={invoice.buyerSite.name}
          legalName={invoice.buyerLegalName}
          registrationNumber={invoice.buyerRegistrationNumber}
          address={invoice.buyerAddress}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Lines</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable table={linesTable} mode="compact" permission={binding.viewPermission} />
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Tax Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <DataTable table={summaryTable} mode="compact" permission={binding.viewPermission} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Totals</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-4">
              <DetailField label="Taxable Value" type="currency" value={invoice.subtotal} />
              <DetailField label="Tax" type="currency" value={invoice.taxAmount} />
              <DetailField label="Total" type="currency" value={invoice.totalAmount} />
            </div>
          </CardContent>
        </Card>
      </div>

      {invoice.creditNotes.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Credit Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <DataTable table={creditNotesTable} mode="compact" permission={binding.viewPermission} />
          </CardContent>
        </Card>
      )}

      {invoice.payment && showSettlements && (
        <Card>
          <CardHeader>
            <CardTitle>Settlements</CardTitle>
          </CardHeader>
          <CardContent>
            <DataTable
              table={settlementsTable}
              mode="compact"
              permission={binding.settlementsViewPermission ?? binding.viewPermission}
              emptyStateConfig={{
                title: 'Nothing settled yet',
                description: 'Settlements recorded on this invoice appear here.',
              }}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
};
