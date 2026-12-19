import { useQueryClient } from '@tanstack/react-query';
import { SITE_CUSTOMER_BILLING } from '@vritti/commerce-permissions/customer-billing';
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
import { CustomerBillingPartyCell } from '@/components/customer-billing/CustomerBillingPartyCell';
import { CUSTOMER_BILLING_TABLE_KEY, useCustomerBillingTable } from '@/hooks/site/customer-billing';
import {
  billedToName,
  type CustomerBillingTableRow,
  type CustomerBillingView,
  CustomerBillingViewValues,
  customerBillingDocumentTypeConfig,
  customerBillingViewConfig,
} from '@/schemas/customer-billing';

const VIEW_OPTIONS = Object.entries(customerBillingViewConfig).map(([value, { label }]) => ({ label, value }));

interface CustomerBillingTableProps {
  view: CustomerBillingView;
  onViewChange: (view: CustomerBillingView) => void;
}

// One view's invoices; each view keeps its own saved table state on the server
const CustomerBillingTable: React.FC<CustomerBillingTableProps> = ({ view, onViewChange }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const customerBillingTableQuery = useCustomerBillingTable(view);
  const issued = view === CustomerBillingViewValues.ISSUED;

  const columns = useMemo<ColumnDef<CustomerBillingTableRow>[]>(
    () => [
      {
        accessorKey: 'invoiceNumber',
        header: 'Number',
        cell: ({ row }) => (
          <div className="flex flex-col items-center">
            <StringCell value={row.original.invoiceNumber} mono />
            <span className="text-xs text-muted-foreground">
              {customerBillingDocumentTypeConfig[row.original.documentType].label}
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
              <CustomerBillingPartyCell
                name={billedToName(row.original)}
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
              <CustomerBillingPartyCell
                name={row.original.sellerSite.name}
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
                permission: SITE_CUSTOMER_BILLING.view,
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

  const customerBillingTable = useDataTable({
    columns,
    slug: customerBillingViewConfig[view].tableSlug,
    label: 'customer invoice',
    query: customerBillingTableQuery,
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: CUSTOMER_BILLING_TABLE_KEY }),
  });

  return (
    <DataTable
      table={customerBillingTable}
      permission={SITE_CUSTOMER_BILLING.view}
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
              result?.value === CustomerBillingViewValues.RECEIVED
                ? CustomerBillingViewValues.RECEIVED
                : CustomerBillingViewValues.ISSUED,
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

// `…/customer-billing` at a site — the tax invoices it raised on stock it issued (Issued) and those raised on stock issued
// to it (Received); a row opens its invoice
export const CustomerBillingPage = () => {
  // The view is a request parameter, not saved with the table: the list opens on what the site issued
  const [view, setView] = useState<CustomerBillingView>(CustomerBillingViewValues.ISSUED);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Customer Billing"
        description="Tax invoices raised on stock moved between our sites under different tax registrations"
      />
      <CustomerBillingTable key={view} view={view} onViewChange={setView} />
    </div>
  );
};
