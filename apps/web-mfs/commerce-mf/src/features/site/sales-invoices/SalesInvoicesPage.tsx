import { useQueryClient } from '@tanstack/react-query';
import { SITE_SALES_INVOICES } from '@vritti/commerce-permissions/sales-invoices';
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
import { SALES_INVOICES_TABLE_KEY, useSalesInvoicesTable } from '@/hooks/site/sales-invoices';
import {
  type SalesInvoiceTableRow,
  type SalesInvoiceView,
  SalesInvoiceViewValues,
  salesInvoiceDocumentTypeConfig,
  salesInvoiceViewConfig,
} from '@/schemas/sales-invoices';

const VIEW_OPTIONS = Object.entries(salesInvoiceViewConfig).map(([value, { label }]) => ({ label, value }));

interface SalesInvoicesTableProps {
  view: SalesInvoiceView;
  onViewChange: (view: SalesInvoiceView) => void;
}

// One view's invoices; each view keeps its own saved table state on the server
const SalesInvoicesTable: React.FC<SalesInvoicesTableProps> = ({ view, onViewChange }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const salesInvoicesTableQuery = useSalesInvoicesTable(view);
  const issued = view === SalesInvoiceViewValues.ISSUED;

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
      issued
        ? {
            id: 'buyerSite',
            header: 'Billed To',
            cell: ({ row }) => (
              <SalesInvoicePartyCell
                site={row.original.buyerSite}
                registrationNumber={row.original.buyerRegistrationNumber}
              />
            ),
            meta: { grow: true },
            size: 220,
          }
        : {
            id: 'sellerSite',
            header: 'Billed By',
            cell: ({ row }) => (
              <SalesInvoicePartyCell
                site={row.original.sellerSite}
                registrationNumber={row.original.sellerRegistrationNumber}
              />
            ),
            meta: { grow: true },
            size: 220,
          },
      {
        accessorKey: 'subtotal',
        header: 'Taxable Value',
        cell: ({ row }) => <CurrencyCell value={row.original.subtotal} />,
        size: 150,
      },
      {
        accessorKey: 'taxAmount',
        header: 'Tax',
        cell: ({ row }) => <CurrencyCell value={row.original.taxAmount} />,
        size: 130,
      },
      {
        accessorKey: 'totalAmount',
        header: 'Total',
        cell: ({ row }) => <CurrencyCell value={row.original.totalAmount} />,
        enableSorting: true,
        size: 150,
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
                permission: SITE_SALES_INVOICES.view,
                onClick: () => navigate(buildSlug(row.original.invoiceNumber, row.original.id)),
              },
            ]}
          />
        ),
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [issued, navigate],
  );

  const salesInvoicesTable = useDataTable({
    columns,
    slug: salesInvoiceViewConfig[view].tableSlug,
    label: 'sales invoice',
    query: salesInvoicesTableQuery,
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: SALES_INVOICES_TABLE_KEY }),
  });

  return (
    <DataTable
      table={salesInvoicesTable}
      permission={SITE_SALES_INVOICES.view}
      contextBar={
        <SelectFilter
          key="view"
          name="view"
          label="Show"
          options={VIEW_OPTIONS}
          clearable={false}
          value={view}
          onChange={(result) =>
            onViewChange(
              result?.value === SalesInvoiceViewValues.RECEIVED
                ? SalesInvoiceViewValues.RECEIVED
                : SalesInvoiceViewValues.ISSUED,
            )
          }
          mode="context"
        />
      }
      searchConfig={{ columns: [{ id: 'invoiceNumber', label: 'Invoice Number' }], searchAll: true }}
      emptyStateConfig={{
        icon: ReceiptText,
        title: issued ? 'No invoices issued' : 'No invoices received',
        description: issued
          ? 'A tax invoice is raised when this site issues a stock transfer to a site under another tax registration.'
          : 'Invoices appear here when a site under another tax registration issues a stock transfer to this site.',
      }}
    />
  );
};

// `…/sales-invoices` at a site — the tax invoices it raised on stock it issued (Issued) and those raised on stock issued
// to it (Received); a row opens its invoice
export const SalesInvoicesPage = () => {
  // The view is a request parameter, not saved with the table: the list opens on what the site issued
  const [view, setView] = useState<SalesInvoiceView>(SalesInvoiceViewValues.ISSUED);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Sales Invoices"
        description="Tax invoices raised on stock moved between our sites under different tax registrations"
      />
      <SalesInvoicesTable key={view} view={view} onViewChange={setView} />
    </div>
  );
};
