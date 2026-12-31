import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { Badge } from '@vritti/quantum-ui/Badge';
import {
  type ColumnDef,
  DataTable,
  type DataTableMode,
  type DataTableQuery,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { pluralize } from '@vritti/quantum-ui/pluralize';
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
    accessorKey: 'name',
    header: 'Unit',
    size: 200,
    cell: ({ row }) => (
      <div className="flex flex-col items-center gap-0.5">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <StringCell value={row.original.name} />
          {!row.original.isStandard && <Badge variant="outline">Your own</Badge>}
        </div>
        <StringCell value={row.original.symbol} mono className="text-xs text-muted-foreground" />
      </div>
    ),
    enableSorting: true,
  },
  {
    id: 'size',
    header: 'Size',
    size: 240,
    cell: ({ row }) => (
      <div className="flex flex-col items-center gap-0.5">
        <UomSizeCell unit={row.original} />
        <span className="text-xs text-muted-foreground">
          {row.original.decimals === 0 ? 'Whole numbers' : pluralize('decimal', row.original.decimals, true)}
        </span>
      </div>
    ),
    enableSorting: true,
  },
  {
    accessorKey: 'isOn',
    header: 'Status',
    size: 130,
    cell: ({ row }) =>
      row.original.isStandard && row.original.unCode !== null ? (
        <UomSwitch unit={row.original} unCode={row.original.unCode} />
      ) : null,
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
  // fill inside the measure's details panel, tab when the table is the tab's whole content
  mode: DataTableMode;
  slug: string;
  label: string;
  query: DataTableQuery<UomData>;
  onStatePush: () => unknown;
  addButton: React.ReactNode;
  emptyDescription: string;
}

// The table of a measure's units or of the packing units, each standard one with its switch
export const UnitsTable: React.FC<UnitsTableProps> = ({
  mode,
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
      mode={mode}
      permission={ORG_UOM.view}
      contextBar={
        <>
          <SelectFilter name="isStandard" label="Type" options={TYPE_OPTIONS} placeholder="All" mode="context" />
          <SelectFilter name="isOn" label="Status" options={ON_OPTIONS} placeholder="All" mode="context" />
        </>
      }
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
