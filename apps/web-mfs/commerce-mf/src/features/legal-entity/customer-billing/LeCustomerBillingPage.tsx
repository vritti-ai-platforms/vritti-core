import { useQueryClient } from '@tanstack/react-query';
import { LE_CUSTOMER_BILLING } from '@vritti/commerce-permissions/customer-billing';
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
import { CustomerBillingPartyCell } from '@/components/customer-billing/CustomerBillingPartyCell';
import { CustomerBillingPaymentStatusBadge } from '@/components/customer-billing/CustomerBillingPaymentStatusBadge';
import { LE_CUSTOMER_BILLING_TABLE_KEY, useLeCustomerBillingTable } from '@/hooks/legal-entity/customer-billing';
import {
  billedToName,
  type CustomerBillingTableRow,
  customerBillingDocumentTypeConfig,
  type LeCustomerBillingView,
  LeCustomerBillingViewValues,
  leCustomerBillingViewConfig,
} from '@/schemas/customer-billing';

const VIEW_OPTIONS = Object.entries(leCustomerBillingViewConfig).map(([value, { label }]) => ({ label, value }));

const EMPTY_STATES: Record<LeCustomerBillingView, { title: string; description: string }> = {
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
function viewOf(value: unknown): LeCustomerBillingView {
  if (value === LeCustomerBillingViewValues.RECEIVED) return LeCustomerBillingViewValues.RECEIVED;
  if (value === LeCustomerBillingViewValues.E_INVOICE_PENDING) return LeCustomerBillingViewValues.E_INVOICE_PENDING;
  return LeCustomerBillingViewValues.ISSUED;
}

interface LeCustomerBillingTableProps {
  view: LeCustomerBillingView;
  onViewChange: (view: LeCustomerBillingView) => void;
}

// One view's invoices; each view keeps its own saved table state on the server
const LeCustomerBillingTable: React.FC<LeCustomerBillingTableProps> = ({ view, onViewChange }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const tableQuery = useLeCustomerBillingTable(view);
  const received = view === LeCustomerBillingViewValues.RECEIVED;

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
      {
        id: 'sellerSite',
        header: 'Billed By',
        cell: ({ row }) => (
          <CustomerBillingPartyCell
            name={row.original.sellerSite.name}
            registrationNumber={row.original.sellerRegistrationNumber}
          />
        ),
        size: 200,
      },
      {
        id: 'buyerSite',
        header: 'Billed To',
        cell: ({ row }) => (
          <CustomerBillingPartyCell
            name={billedToName(row.original)}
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
            {row.original.paymentStatus && <CustomerBillingPaymentStatusBadge status={row.original.paymentStatus} />}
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
                permission: LE_CUSTOMER_BILLING.view,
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
    slug: leCustomerBillingViewConfig[view].tableSlug,
    label: 'customer invoice',
    query: tableQuery,
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: LE_CUSTOMER_BILLING_TABLE_KEY }),
  });

  return (
    <DataTable
      table={table}
      permission={LE_CUSTOMER_BILLING.view}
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

// `…/customer-billing` at a legal entity — the invoices and credit notes its sites raised to our other companies (Issued),
// those raised to it (Received) and its own still waiting for an e-invoice reference; a row opens its document
export const LeCustomerBillingPage = () => {
  const [view, setView] = useState<LeCustomerBillingView>(LeCustomerBillingViewValues.ISSUED);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Customer Billing"
        description="Invoices and credit notes on stock moved between our sites, and what our companies settled on them"
      />
      <LeCustomerBillingTable key={view} view={view} onViewChange={setView} />
    </div>
  );
};
