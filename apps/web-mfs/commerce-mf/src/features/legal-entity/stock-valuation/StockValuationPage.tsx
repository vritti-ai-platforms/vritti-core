import { useQueryClient } from '@tanstack/react-query';
import { LE_STOCK_VALUATION } from '@vritti/commerce-permissions/stock-valuation';
import { Button } from '@vritti/quantum-ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@vritti/quantum-ui/Card';
import {
  type ColumnDef,
  CurrencyCell,
  DataTable,
  DateTimeCell,
  NumberCell,
  RowActions,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { buildSlug } from '@vritti/quantum-ui/slug';
import { Calculator, Eye, Pencil } from 'lucide-react';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LE_VALUATION_RUNS_TABLE_KEY,
  useValuationRunsTable,
  useValuationSettings,
} from '@/hooks/legal-entity/stock-valuation';
import { PRICE_CONTROL_LABEL } from '@/schemas/item-valuation';
import { VALUATION_RUN_METHOD_LABEL, type ValuationRun, ValuationRunMethodValues } from '@/schemas/stock-valuation';
import { ValuationSettingsDialog } from './forms/ValuationSettingsDialog';
import { ValueStockDialog } from './forms/ValueStockDialog';

// How the company values its stock, and the period-end runs that value a site's stock another way
export const StockValuationPage = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: settings, isLoading: settingsLoading } = useValuationSettings();
  const tableQuery = useValuationRunsTable();
  const settingsDialog = useDialog();
  const runDialog = useDialog();

  const columns = useMemo<ColumnDef<ValuationRun>[]>(
    () => [
      { accessorKey: 'siteName', header: 'Site', enableSorting: false },
      {
        accessorKey: 'method',
        header: 'Method',
        cell: ({ row }) => VALUATION_RUN_METHOD_LABEL[row.original.method],
        enableSorting: true,
      },
      {
        accessorKey: 'itemCount',
        header: 'Items',
        cell: ({ row }) => <NumberCell value={row.original.itemCount} />,
        enableSorting: false,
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
        accessorKey: 'createdAt',
        header: 'Valued On',
        cell: ({ row }) => <DateTimeCell value={row.original.createdAt} />,
        enableSorting: true,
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
                permission: LE_STOCK_VALUATION.view,
                onClick: () => navigate(`runs/${buildSlug(row.original.siteName, row.original.id)}`),
              },
            ]}
          />
        ),
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [navigate],
  );

  const table = useDataTable({
    columns,
    slug: 'commerce-le-valuation-runs',
    label: 'valuation run',
    query: tableQuery,
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: LE_VALUATION_RUNS_TABLE_KEY }),
  });

  const valueStockButton = (
    <Button
      size="sm"
      startAdornment={<Calculator className="size-4" />}
      onClick={runDialog.open}
      permission={LE_STOCK_VALUATION.runs.add}
    >
      Value Stock
    </Button>
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Stock Valuation"
        description="How this company values its stock, and what its stock comes to at period end."
      />

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <CardTitle>How Stock Is Valued</CardTitle>
            <CardDescription>
              An item takes this when a site starts to carry it; each site can change it on the item.
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            startAdornment={<Pencil className="size-4" />}
            onClick={settingsDialog.open}
            permission={LE_STOCK_VALUATION.settings.edit}
            disabled={!settings}
          >
            Edit
          </Button>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <DetailField
              label="Price Control for New Items"
              type="string"
              value={settings && PRICE_CONTROL_LABEL[settings.defaultPriceControl]}
              loading={settingsLoading}
            />
            <DetailField
              label="Reports First In, First Out"
              type="string"
              value={settings && (settings.reportsFifo ? 'Yes' : 'No')}
              loading={settingsLoading}
            />
          </div>
        </CardContent>
      </Card>

      <DataTable
        table={table}
        permission={LE_STOCK_VALUATION.view}
        toolbarActions={{ actions: valueStockButton }}
        emptyStateConfig={{
          icon: Calculator,
          title: 'No valuation runs',
          description: "Value a site's stock on hand to see what it comes to by another method.",
          action: valueStockButton,
        }}
      />

      {settings && (
        <>
          <Dialog
            handle={settingsDialog}
            icon={Pencil}
            title="How Stock Is Valued"
            description="Items the sites already carry keep how they are valued."
            content={(close) => <ValuationSettingsDialog settings={settings} onSuccess={close} onCancel={close} />}
          />
          <Dialog
            handle={runDialog}
            icon={Calculator}
            title="Value Stock"
            description="Values everything the site holds now. No price changes and nothing is posted."
            content={(close) => (
              <ValueStockDialog
                method={settings.reportsFifo ? ValuationRunMethodValues.FIFO : ValuationRunMethodValues.LOWEST_VALUE}
                onSuccess={close}
                onCancel={close}
              />
            )}
          />
        </>
      )}
    </div>
  );
};
