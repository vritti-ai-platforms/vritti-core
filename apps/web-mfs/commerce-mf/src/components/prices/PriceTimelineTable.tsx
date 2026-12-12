import { useQueryClient } from '@tanstack/react-query';
import {
  type ColumnDef,
  CurrencyCell,
  DataTable,
  type DataTableEmptyConfig,
  type DataTableQuery,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { useFormatters, useWorkspaceTimeZone } from '@vritti/quantum-ui/hooks';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { type TimelinePeriod, timelineColumn, timelineWindowCondition } from '@vritti/quantum-ui/Timeline';
import { isoTodayDate } from '@vritti/quantum-ui/timezone';
import type React from 'react';
import { useMemo } from 'react';
import type { PriceTimelineRow, PriceTimelineSpan } from '@/schemas/suppliers';
import { toPriceSegments } from './priceSegments';

const IN_FORCE_OPTIONS = [
  { label: 'Priced', value: 'true' },
  { label: 'Not priced', value: 'false' },
];

// Whose price lines a table shows: an item's (a row per supplier) or a supplier's (a row per item)
export type PriceTimelineAxis = 'item' | 'supplier';

interface PriceTimelineTableProps {
  axis: PriceTimelineAxis;
  query: DataTableQuery<PriceTimelineRow>;
  slug: string;
  // the query key to refetch once the table's state is saved
  queryKey: readonly unknown[];
  permission: string;
  mrpViewPermission: string;
  // the site, purchasing org, MRP and as-of pickers the workspace reads the lines with
  contextBar: React.ReactNode;
  // the workspace edits prices: a bar opens its price, a gap adds one there
  onSpanClick?: (row: PriceTimelineRow, span: PriceTimelineSpan) => void;
  onGapClick?: (row: PriceTimelineRow, gap: TimelinePeriod) => void;
  toolbarActions?: React.ReactNode;
  emptyStateConfig: DataTableEmptyConfig;
}

// Price lines at a site in a purchasing org, each with the price it pays over time: the most specific in force — an
// MRP's own before the one for any MRP, the site's own before the one for all its sites. With an MRP picked each
// supplier item is one line priced for it; without, one line per MRP it has prices for. The same table for an item's
// suppliers at a site and for a supplier's items in a purchasing org, only its rows' first column differing
export const PriceTimelineTable: React.FC<PriceTimelineTableProps> = ({
  axis,
  query,
  slug,
  queryKey,
  permission,
  mrpViewPermission,
  contextBar,
  onSpanClick,
  onGapClick,
  toolbarActions,
  emptyStateConfig,
}) => {
  const queryClient = useQueryClient();
  const fmt = useFormatters();
  const today = isoTodayDate(useWorkspaceTimeZone());
  const showMrp = usePermission(mrpViewPermission).available;
  // The as-of day and MRP the rows on screen were read with (the server's copy of the table's context)
  const context = query.data?.state?.filters.context ?? [];
  const readOn = context.find((condition) => condition.field === 'asOf')?.value;
  const asOf = typeof readOn === 'string' && readOn ? readOn : today;
  const linePerMrp = !context.some((condition) => condition.field === 'mrp' && condition.value);

  const columns = useMemo<ColumnDef<PriceTimelineRow>[]>(() => {
    const lead: ColumnDef<PriceTimelineRow> =
      axis === 'item'
        ? {
            id: 'supplierName',
            accessorKey: 'supplierName',
            header: 'Supplier',
            size: 220,
            cell: ({ row }) => (
              <div className="flex min-w-0 flex-col text-start">
                <span className="truncate font-medium">{row.original.supplierName}</span>
                <span className="text-xs text-muted-foreground">{row.original.supplierCode}</span>
              </div>
            ),
          }
        : {
            id: 'inventoryItemName',
            accessorKey: 'inventoryItemName',
            header: 'Item',
            size: 240,
            cell: ({ row }) => (
              <span className="truncate text-start font-medium">{row.original.inventoryItemName}</span>
            ),
          };
    return [
      lead,
      {
        accessorKey: 'supplierItemCode',
        header: 'Item Code',
        size: 130,
        enableSorting: false,
        cell: ({ row }) => <StringCell value={row.original.supplierItemCode} mono />,
      },
      { accessorKey: 'uomSymbol', header: 'Per', size: 80, enableSorting: false },
      ...(showMrp && linePerMrp
        ? [
            {
              accessorKey: 'mrp',
              header: 'MRP',
              size: 110,
              enableSorting: false,
              cell: ({ row }: { row: { original: PriceTimelineRow } }) =>
                row.original.mrp ? (
                  <CurrencyCell value={row.original.mrp} />
                ) : (
                  <span className="text-muted-foreground">Any</span>
                ),
            } satisfies ColumnDef<PriceTimelineRow>,
          ]
        : []),
      {
        id: 'priceOnAsOf',
        accessorKey: 'priceOnAsOf',
        header: 'Price',
        size: 120,
        cell: ({ row }) => <CurrencyCell value={row.original.priceOnAsOf} />,
      },
      timelineColumn<PriceTimelineRow>({
        today,
        context: {},
        marker: { date: asOf, label: 'As of' },
        getSegments: (row) => toPriceSegments(row.spans, asOf, fmt),
        getRowLabel: (row) => `${axis === 'item' ? row.supplierName : row.inventoryItemName} · ${row.uomSymbol}`,
        gapLabel: onGapClick ? '+ Add price' : undefined,
        onSegmentClick:
          onSpanClick &&
          ((row, segment) => {
            const span = row.spans.find((candidate) => `${candidate.priceId}:${candidate.from}` === segment.id);
            if (span) onSpanClick(row, span);
          }),
        onGapClick,
      }),
    ];
  }, [axis, showMrp, linePerMrp, today, asOf, fmt, onSpanClick, onGapClick]);

  const pricesTable = useDataTable({
    columns,
    query,
    slug,
    label: 'price line',
    getRowId: (row) => row.key,
    enableRowSelection: false,
    // the lines are always read on a day: Today by default, rolling to the new day each time the table is opened
    defaultContext: [
      { field: 'asOf', operator: 'equals', value: today, preset: 'today' },
      timelineWindowCondition(today),
    ],
    onStatePush: () => queryClient.invalidateQueries({ queryKey }),
  });

  return (
    <DataTable
      table={pricesTable}
      mode="tab"
      permission={permission}
      contextBar={contextBar}
      searchConfig={{
        columns:
          axis === 'item'
            ? [
                { id: 'supplierName', label: 'Supplier' },
                { id: 'supplierItemCode', label: 'Item code' },
              ]
            : [
                { id: 'inventoryItemName', label: 'Item' },
                { id: 'supplierItemCode', label: 'Item code' },
              ],
        searchAll: true,
      }}
      filters={[<SelectFilter key="inForce" name="inForce" label="Priced on As Of" options={IN_FORCE_OPTIONS} />]}
      toolbarActions={toolbarActions ? { actions: toolbarActions } : undefined}
      emptyStateConfig={emptyStateConfig}
    />
  );
};
