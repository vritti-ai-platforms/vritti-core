import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { Badge } from '@vritti/quantum-ui/Badge';
import {
  type ColumnDef,
  DataTable,
  type DataTableQuery,
  NumberCell,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { Ruler } from 'lucide-react';
import type React from 'react';
import type { UomData } from '@/schemas/uom';
import { UomActions } from './UomActions';
import { UomSizeCell } from './UomSizeCell';
import { UomSwitch } from './UomSwitch';

const ON_OPTIONS = [
  { value: 'true', label: 'On' },
  { value: 'false', label: 'Off' },
];

const TYPE_OPTIONS = [
  { value: 'true', label: 'Standard' },
  { value: 'false', label: 'Your own' },
];

const COLUMNS: ColumnDef<UomData>[] = [
  {
    accessorKey: 'isOn',
    header: 'On',
    cell: ({ row }) =>
      row.original.isStandard && row.original.unCode !== null ? (
        <UomSwitch unit={row.original} unCode={row.original.unCode} />
      ) : null,
    enableSorting: true,
  },
  { accessorKey: 'name', header: 'Name', enableSorting: true },
  {
    accessorKey: 'symbol',
    header: 'Symbol',
    cell: ({ row }) => <StringCell value={row.original.symbol} mono />,
    enableSorting: true,
  },
  { id: 'size', header: 'Size', cell: ({ row }) => <UomSizeCell unit={row.original} />, enableSorting: true },
  {
    accessorKey: 'decimals',
    header: 'Decimals',
    cell: ({ row }) => <NumberCell value={row.original.decimals} />,
    enableSorting: true,
  },
  {
    accessorKey: 'isStandard',
    header: 'Type',
    cell: ({ row }) => (
      <Badge variant={row.original.isStandard ? 'secondary' : 'outline'}>
        {row.original.isStandard ? 'Standard' : 'Your own'}
      </Badge>
    ),
    enableSorting: true,
  },
  {
    id: 'actions',
    header: '',
    cell: ({ row }) => (row.original.id === null ? null : <UomActions id={row.original.id} unit={row.original} />),
    enableSorting: false,
    enableHiding: false,
  },
];

// A listed unit keeps its code as its id, on or off; an own one has its row's
function unitRowId(unit: UomData): string {
  return unit.isStandard ? `standard-${unit.unCode}` : `own-${unit.id}`;
}

interface UnitsTableProps {
  slug: string;
  label: string;
  query: DataTableQuery<UomData>;
  onStatePush: () => unknown;
  addButton: React.ReactNode;
  emptyDescription: string;
}

// The table of a measure's units or of the packing units, each standard one with its switch
export const UnitsTable: React.FC<UnitsTableProps> = ({
  slug,
  label,
  query,
  onStatePush,
  addButton,
  emptyDescription,
}) => {
  const unitsTable = useDataTable({
    columns: COLUMNS,
    slug,
    label,
    query,
    getRowId: unitRowId,
    enableRowSelection: false,
    enableMultiSort: false,
    onStatePush,
  });

  return (
    <DataTable
      table={unitsTable}
      mode="fill"
      permission={ORG_UOM.view}
      filters={[
        <SelectFilter key="isOn" name="isOn" label="Status" options={ON_OPTIONS} />,
        <SelectFilter key="isStandard" name="isStandard" label="Type" options={TYPE_OPTIONS} />,
      ]}
      searchConfig={{
        columns: [
          { id: 'name', label: 'Name' },
          { id: 'symbol', label: 'Symbol' },
          { id: 'unCode', label: 'Code' },
        ],
        searchAll: true,
      }}
      toolbarActions={{ actions: addButton }}
      emptyStateConfig={{ icon: Ruler, title: 'No units', description: emptyDescription, action: addButton }}
    />
  );
};
