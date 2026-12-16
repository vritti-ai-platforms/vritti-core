import { SITE_SALES_INVOICES } from '@vritti/commerce-permissions/sales-invoices';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@vritti/quantum-ui/Card';
import { type ColumnDef, CurrencyCell, DataTable, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { useFormatters, useSlugParams } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { Typography } from '@vritti/quantum-ui/Typography';
import { Printer } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { useDownloadSalesInvoicePdf, useSalesInvoice } from '@/hooks/site/sales-invoices';
import {
  formatPlaceOfSupply,
  formatSalesInvoiceAddress,
  type SalesInvoiceAddress,
  type SalesInvoiceLine,
  type SalesInvoiceTax,
  salesInvoiceDocumentTypeConfig,
} from '@/schemas/sales-invoices';
import { openPdf } from '@/utils/openPdf';
import { SalesInvoiceSourceLink } from './components/SalesInvoiceSourceLink';

interface PartyCardProps {
  title: string;
  siteName: string;
  legalName: string;
  registrationNumber: string;
  address: SalesInvoiceAddress | null;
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
        <DetailField label="Address" type="string" value={address ? formatSalesInvoiceAddress(address) : null} />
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

// `…/sales-invoices/:invoiceSlug` — a tax invoice as printed: seller and buyer with tax registration numbers and place of supply, its
// lines with commodity code and tax per component, the tax summary and totals; the PDF prints it and the transfer it was raised on opens
export const SalesInvoiceDetailPage = () => {
  const { id } = useSlugParams('invoiceSlug');
  const fmt = useFormatters();
  const { data: invoice } = useSalesInvoice(id);
  const downloadPdfMutation = useDownloadSalesInvoicePdf({ onSuccess: openPdf });
  const document = salesInvoiceDocumentTypeConfig[invoice.documentType];
  const components = useMemo(() => taxComponents(invoice.taxSummary), [invoice.taxSummary]);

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
    slug: 'commerce-site-sales-invoice-lines',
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
    slug: 'commerce-site-sales-invoice-tax-summary',
    label: 'tax',
    query: { data: { result: invoice.taxSummary, count: invoice.taxSummary.length }, isLoading: false },
    enableRowSelection: false,
    enableSorting: false,
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={invoice.invoiceNumber}
        titleSlot={<Badge variant={document.variant}>{document.label}</Badge>}
        description={`${invoice.sellerSite.name} → ${invoice.buyerSite.name}`}
        actions={
          <div className="flex items-center gap-2">
            <SalesInvoiceSourceLink issueId={invoice.sourceId} />
            <Button
              size="sm"
              permission={SITE_SALES_INVOICES.view}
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
          <CardTitle>Invoice</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-6">
            <DetailField label="Invoice Date" type="date" value={invoice.invoiceDate} />
            <DetailField
              label="Place of Supply"
              type="string"
              value={invoice.placeOfSupply ? formatPlaceOfSupply(invoice.placeOfSupply) : null}
            />
            <DetailField label="Raised" type="dateTime" value={invoice.createdAt} />
            <DetailField label="E-Invoice Reference" type="string" value={invoice.eInvoiceReference} mono />
            <DetailField label="E-Invoice Ack. Number" type="string" value={invoice.eInvoiceAckNumber} mono />
            <DetailField label="E-Invoice Ack. Date" type="dateTime" value={invoice.eInvoiceAckDate} />
          </div>
        </CardContent>
      </Card>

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
          <DataTable table={linesTable} mode="compact" permission={SITE_SALES_INVOICES.view} />
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Tax Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <DataTable table={summaryTable} mode="compact" permission={SITE_SALES_INVOICES.view} />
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
              <DetailField label="Invoice Total" type="currency" value={invoice.totalAmount} />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
