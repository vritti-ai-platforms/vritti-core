import { useQueryClient } from '@tanstack/react-query';
import { LE_STOCK_VALUATION } from '@vritti/commerce-permissions/stock-valuation';
import { Card, CardContent } from '@vritti/quantum-ui/Card';
import { type ColumnDef, CurrencyCell, DataTable, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { useFormatters, useSlugParams } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { Calculator } from 'lucide-react';
import { useMemo } from 'react';
import {
  useValuationRun,
  useValuationRunItemsTable,
  valuationRunItemsTableKey,
} from '@/hooks/legal-entity/stock-valuation';
import { VALUATION_RUN_METHOD_LABEL, type ValuationRunItem } from '@/schemas/stock-valuation';

// One valuation run: what the site's stock came to by the run's method against its book value, item by item
export const ValuationRunDetailPage = () => {
  const { id } = useSlugParams('runSlug');
  const queryClient = useQueryClient();
  const fmt = useFormatters();
  const { data: run } = useValuationRun(id);
  const tableQuery = useValuationRunItemsTable(id);

  const columns = useMemo<ColumnDef<ValuationRunItem>[]>(
    () => [
      { accessorKey: 'inventoryItemName', header: 'Item', enableSorting: true },
      {
        accessorKey: 'inventoryItemSku',
        header: 'SKU',
        cell: ({ row }) => <StringCell value={row.original.inventoryItemSku} mono />,
        enableSorting: true,
      },
      {
        accessorKey: 'onHand',
        header: 'On Hand',
        cell: ({ row }) => (
          <span className="font-mono">
            {fmt.number(row.original.onHand).primary} {row.original.uomSymbol}
          </span>
        ),
        enableSorting: true,
      },
      {
        accessorKey: 'bookValue',
        header: 'Book Value',
        cell: ({ row }) => <CurrencyCell value={row.original.bookValue} />,
        enableSorting: false,
      },
      {
        accessorKey: 'runValue',
        header: 'Run Value',
        cell: ({ row }) => <CurrencyCell value={row.original.runValue} />,
        enableSorting: false,
      },
      {
        accessorKey: 'difference',
        header: 'Difference',
        cell: ({ row }) => <CurrencyCell value={row.original.difference} />,
        enableSorting: false,
      },
      {
        accessorKey: 'uncoveredQuantity',
        header: 'Not Covered by Receipts',
        cell: ({ row }) =>
          row.original.uncoveredQuantity > 0 ? (
            <span className="font-mono">
              {fmt.number(row.original.uncoveredQuantity).primary} {row.original.uomSymbol}
            </span>
          ) : (
            '—'
          ),
        enableSorting: false,
      },
    ],
    [fmt],
  );

  const table = useDataTable({
    columns,
    slug: 'commerce-le-valuation-run-items',
    label: 'item',
    query: tableQuery,
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: valuationRunItemsTableKey(id) }),
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={run.siteName} description={`${VALUATION_RUN_METHOD_LABEL[run.method]} valuation`} />

      <Card>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
            <DetailField label="Valued On" type="dateTime" value={run.createdAt} />
            <DetailField label="Items" type="number" value={run.itemCount} />
            <DetailField label="Book Value" type="currency" value={run.bookValue} />
            <DetailField label="Run Value" type="currency" value={run.runValue} />
            <DetailField label="Difference" type="currency" value={run.difference} />
          </div>
        </CardContent>
      </Card>

      <DataTable
        table={table}
        permission={LE_STOCK_VALUATION.view}
        searchConfig={{ columns: [{ id: 'inventoryItemName', label: 'Item' }], searchAll: true }}
        emptyStateConfig={{ icon: Calculator, title: 'No items', description: 'The site held no stock.' }}
      />
    </div>
  );
};
