import { ORG_CUSTOMER_BILLING } from '@vritti/commerce-permissions/customer-billing';
import { type ColumnDef, CurrencyCell, DataTable, NumberCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { Scale } from 'lucide-react';
import { useMemo } from 'react';
import { useIntercompanyBalances } from '@/hooks/organization/customer-billing';
import type { IntercompanyBalance } from '@/schemas/customer-billing';

// `…/customer-billing` at the organization — for each pair of its companies and each currency, what the invoices between
// them came to, what credit notes took back, what was settled and what is still owed
export const IntercompanyBalancesPage = () => {
  const balancesQuery = useIntercompanyBalances();

  const columns = useMemo<ColumnDef<IntercompanyBalance>[]>(
    () => [
      {
        id: 'buyer',
        header: 'Owed By',
        cell: ({ row }) => row.original.buyerLegalEntity.name,
        meta: { grow: true },
        size: 220,
      },
      {
        id: 'seller',
        header: 'Owed To',
        cell: ({ row }) => row.original.sellerLegalEntity.name,
        meta: { grow: true },
        size: 220,
      },
      {
        accessorKey: 'openInvoiceCount',
        header: 'Open Invoices',
        cell: ({ row }) => <NumberCell value={row.original.openInvoiceCount} />,
        size: 130,
      },
      {
        accessorKey: 'invoicedAmount',
        header: 'Invoiced',
        cell: ({ row }) => <CurrencyCell value={row.original.invoicedAmount} />,
        size: 150,
      },
      {
        accessorKey: 'creditedAmount',
        header: 'Credited',
        cell: ({ row }) => <CurrencyCell value={row.original.creditedAmount} />,
        size: 150,
      },
      {
        accessorKey: 'paidAmount',
        header: 'Settled',
        cell: ({ row }) => <CurrencyCell value={row.original.paidAmount} />,
        size: 150,
      },
      {
        accessorKey: 'outstandingAmount',
        header: 'Outstanding',
        cell: ({ row }) => <CurrencyCell value={row.original.outstandingAmount} />,
        size: 150,
      },
    ],
    [],
  );

  const table = useDataTable({
    columns,
    slug: 'commerce-org-intercompany-balances',
    label: 'balance',
    query: {
      data: balancesQuery.data && { result: balancesQuery.data, count: balancesQuery.data.length },
      isLoading: balancesQuery.isLoading,
    },
    enableRowSelection: false,
    enableSorting: false,
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Intercompany Balances"
        description="What our companies owe each other on the invoices for stock moved between their sites"
      />
      <DataTable
        table={table}
        permission={ORG_CUSTOMER_BILLING.view}
        emptyStateConfig={{
          icon: Scale,
          title: 'Nothing owed between companies',
          description: 'Balances appear here once a site issues stock to a site of another of our companies.',
        }}
      />
    </div>
  );
};
