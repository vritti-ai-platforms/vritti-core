import { LE_IMPORT_CONSIGNMENTS } from '@vritti/commerce-permissions/import-consignments';
import { Alert } from '@vritti/quantum-ui/Alert';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '@vritti/quantum-ui/Card';
import { type ColumnDef, CurrencyCell, DataTable, useDataTable } from '@vritti/quantum-ui/DataTable';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { Calculator } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { useImportWorkings } from '@/hooks/legal-entity/import-consignments';
import type { ImportConsignment, ImportWorkedLine } from '@/schemas/import-consignments';

interface DutyTabProps {
  consignment: ImportConsignment;
}

// How a consignment's customs value, duty and costs work out, line by line: as customs assessed them, else from the
// import rules, with what is still missing for them
export const DutyTab: React.FC<DutyTabProps> = ({ consignment }) => {
  const fmt = useFormatters();
  const workingsQuery = useImportWorkings(consignment.id);
  const workings = workingsQuery.data;

  const columns = useMemo<ColumnDef<ImportWorkedLine>[]>(
    () => [
      { accessorKey: 'inventoryItemName', header: 'Item', meta: { grow: true } },
      {
        accessorKey: 'goodsValue',
        header: 'Goods',
        cell: ({ row }) => <CurrencyCell value={row.original.goodsValue} />,
      },
      { accessorKey: 'freight', header: 'Freight', cell: ({ row }) => <CurrencyCell value={row.original.freight} /> },
      {
        accessorKey: 'insurance',
        header: 'Insurance',
        cell: ({ row }) => <CurrencyCell value={row.original.insurance} />,
      },
      {
        accessorKey: 'customsValue',
        header: 'Customs Value',
        cell: ({ row }) => <CurrencyCell value={row.original.customsValue} />,
      },
      { accessorKey: 'duty', header: 'Duty', cell: ({ row }) => <CurrencyCell value={row.original.duty} /> },
      {
        accessorKey: 'recoverableTax',
        header: 'Recoverable Tax',
        cell: ({ row }) => <CurrencyCell value={row.original.recoverableTax} />,
      },
      { accessorKey: 'costs', header: 'Costs', cell: ({ row }) => <CurrencyCell value={row.original.costs} /> },
      { accessorKey: 'landed', header: 'On Stock', cell: ({ row }) => <CurrencyCell value={row.original.landed} /> },
    ],
    [],
  );

  const linesTable = useDataTable({
    columns,
    query: {
      data: workings && { result: workings.lines, count: workings.lines.length },
      isLoading: workingsQuery.isLoading,
      isFetching: workingsQuery.isFetching,
    },
    slug: 'commerce-le-import-consignment-workings',
    label: 'line',
    enableRowSelection: false,
    enableSorting: false,
  });

  return (
    <div className="flex flex-col gap-6">
      {workings && workings.issues.length > 0 && (
        <Alert
          variant="warning"
          title="The duty is not known yet"
          description={
            <ul className="list-disc pl-4">
              {workings.issues.map((issue) => (
                <li key={`${issue.lineId}-${issue.message}`}>{issue.message}</li>
              ))}
            </ul>
          }
        />
      )}
      {workings && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Import Total</CardTitle>
            {workings.isAssessed ? (
              <Badge variant="success">Assessed by Customs</Badge>
            ) : (
              <Badge variant="outline">Estimated for {fmt.date(workings.onDate).primary}</Badge>
            )}
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-6 lg:grid-cols-5">
            <DetailField label="Customs Value" type="currency" value={workings.customsValue} />
            <DetailField label="Duty" type="currency" value={workings.duty} />
            <DetailField label="Recoverable Tax" type="currency" value={workings.recoverableTax} />
            <DetailField label="Freight, Insurance and Clearance" type="currency" value={workings.costs} />
            <DetailField label="On Stock So Far" type="currency" value={workings.landed} />
            {workings.charges.map((charge) => (
              <DetailField key={charge.code} label={charge.name} type="currency" value={charge.amount} />
            ))}
          </CardContent>
        </Card>
      )}
      <DataTable
        table={linesTable}
        mode="compact"
        permission={LE_IMPORT_CONSIGNMENTS.view}
        emptyStateConfig={{
          icon: Calculator,
          title: 'No goods',
          description: 'Add the goods of this import to work its duty out.',
        }}
      />
    </div>
  );
};
