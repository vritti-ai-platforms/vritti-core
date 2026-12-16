import { useQueryClient } from '@tanstack/react-query';
import { LE_SALES_INVOICES } from '@vritti/commerce-permissions/sales-invoices';
import { Badge } from '@vritti/quantum-ui/Badge';
import {
  type ColumnDef,
  CurrencyCell,
  DataTable,
  DateCell,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { buildSlug } from '@vritti/quantum-ui/slug';
import { Eye, ReceiptText } from 'lucide-react';
import type React from 'react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SalesInvoicePartyCell } from '@/components/sales-invoices/SalesInvoicePartyCell';
import { SalesInvoicePaymentStatusBadge } from '@/components/sales-invoices/SalesInvoicePaymentStatusBadge';
import { LE_SALES_INVOICES_TABLE_KEY, useLeSalesInvoicesTable } from '@/hooks/legal-entity/sales-invoices';
import {
  type LeSalesInvoiceView,
  LeSalesInvoiceViewValues,
  leSalesInvoiceViewConfig,
  type SalesInvoiceTableRow,
  salesInvoiceDocumentTypeConfig,
} from '@/schemas/sales-invoices';

const VIEW_OPTIONS = Object.entries(leSalesInvoiceViewConfig).map(([value, { label }]) => ({ label, value }));

const EMPTY_STATES: Record<LeSalesInvoiceView, { title: string; description: string }> = {
  ISSUED: {
    title: 'No invoices issued',
    description:
      "A tax invoice is raised when one of this company's sites issues a stock transfer to a site under another tax registration.",
  },
  RECEIVED: {
    title: 'No invoices received',
    description: 'Invoices appear here when another of our companies issues a stock transfer to one of its sites.',
  },
  E_INVOICE_PENDING: {
    title: 'No e-invoice references pending',
    description: 'Every invoice that needs an e-invoice reference has one.',
  },
};

// Narrows the view filter's value to a view, the issued view when it is cleared
function viewOf(value: unknown): LeSalesInvoiceView {
  if (value === LeSalesInvoiceViewValues.RECEIVED) return LeSalesInvoiceViewValues.RECEIVED;
  if (value === LeSalesInvoiceViewValues.E_INVOICE_PENDING) return LeSalesInvoiceViewValues.E_INVOICE_PENDING;
  return LeSalesInvoiceViewValues.ISSUED;
}

interface LeSalesInvoicesTableProps {
  view: LeSalesInvoiceView;
  onViewChange: (view: LeSalesInvoiceView) => void;
}

// One view's invoices; each view keeps its own saved table state on the server
const LeSalesInvoicesTable: React.FC<LeSalesInvoicesTableProps> = ({ view, onViewChange }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const tableQuery = useLeSalesInvoicesTable(view);
  const received = view === LeSalesInvoiceViewValues.RECEIVED;

  const columns = useMemo<ColumnDef<SalesInvoiceTableRow>[]>(
    () => [
      {
        accessorKey: 'invoiceNumber',
        header: 'Number',
        cell: ({ row }) => (
          <div className="flex flex-col items-center">
            <StringCell value={row.original.invoiceNumber} mono />
            <span className="text-xs text-muted-foreground">
              {salesInvoiceDocumentTypeConfig[row.original.documentType].label}
            </span>
          </div>
        ),
        enableSorting: true,
        size: 180,
      },
      {
        accessorKey: 'invoiceDate',
        header: 'Date',
        cell: ({ row }) => <DateCell value={row.original.invoiceDate} />,
        enableSorting: true,
        size: 130,
      },
      {
        id: 'sellerSite',
        header: 'Billed By',
        cell: ({ row }) => (
          <SalesInvoicePartyCell
            site={row.original.sellerSite}
            registrationNumber={row.original.sellerRegistrationNumber}
          />
        ),
        size: 200,
      },
      {
        id: 'buyerSite',
        header: 'Billed To',
        cell: ({ row }) => (
          <SalesInvoicePartyCell
            site={row.original.buyerSite}
            registrationNumber={row.original.buyerRegistrationNumber}
          />
        ),
        size: 200,
      },
      {
        accessorKey: 'totalAmount',
        header: 'Total',
        cell: ({ row }) => <CurrencyCell value={row.original.totalAmount} />,
        enableSorting: true,
        size: 150,
      },
      {
        accessorKey: 'dueDate',
        header: 'Due',
        cell: ({ row }) => <DateCell value={row.original.dueDate} />,
        enableSorting: true,
        size: 130,
      },
      {
        accessorKey: 'paymentStatus',
        header: 'Status',
        cell: ({ row }) => (
          <div className="flex flex-wrap items-center justify-center gap-1">
            {row.original.paymentStatus && <SalesInvoicePaymentStatusBadge status={row.original.paymentStatus} />}
            {!received && row.original.eInvoicePending && <Badge variant="warning">E-invoice pending</Badge>}
          </div>
        ),
        meta: { grow: true },
        size: 180,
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
                permission: LE_SALES_INVOICES.view,
                onClick: () => navigate(buildSlug(row.original.invoiceNumber, row.original.id)),
              },
            ]}
          />
        ),
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [received, navigate],
  );

  const table = useDataTable({
    columns,
    slug: leSalesInvoiceViewConfig[view].tableSlug,
    label: 'sales invoice',
    query: tableQuery,
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: LE_SALES_INVOICES_TABLE_KEY }),
  });

  return (
    <DataTable
      table={table}
      permission={LE_SALES_INVOICES.view}
      contextBar={
        <SelectFilter
          key="view"
          name="view"
          label="Show"
          options={VIEW_OPTIONS}
          clearable={false}
          value={view}
          onChange={(result) => onViewChange(viewOf(result?.value))}
          mode="context"
        />
      }
      searchConfig={{ columns: [{ id: 'invoiceNumber', label: 'Number' }], searchAll: true }}
      emptyStateConfig={{ icon: ReceiptText, ...EMPTY_STATES[view] }}
    />
  );
};

// `…/sales-invoices` at a legal entity — the invoices and credit notes its sites raised to our other companies (Issued),
// those raised to it (Received) and its own still waiting for an e-invoice reference; a row opens its document
export const LeSalesInvoicesPage = () => {
  const [view, setView] = useState<LeSalesInvoiceView>(LeSalesInvoiceViewValues.ISSUED);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Sales Invoices"
        description="Invoices and credit notes on stock moved between our sites, and what our companies settled on them"
      />
      <LeSalesInvoicesTable key={view} view={view} onViewChange={setView} />
    </div>
  );
};
