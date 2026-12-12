import { useQueryClient } from '@tanstack/react-query';
import { Badge } from '@vritti/quantum-ui/Badge';
import {
  type ColumnDef,
  DataTable,
  type DataTableEmptyConfig,
  type DataTableQuery,
  getDragHandleColumn,
  type RowMove,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { useWorkspaceTimeZone } from '@vritti/quantum-ui/hooks';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { type TimelinePeriod, timelineColumn, timelineWindowCondition } from '@vritti/quantum-ui/Timeline';
import { isoTodayDate } from '@vritti/quantum-ui/timezone';
import type React from 'react';
import { useMemo } from 'react';
import {
  SOURCING_RULE_POSITION_OPTIONS,
  SOURCING_RULE_STATE_LABELS,
  type SourcingRuleSegment,
  SourcingRuleStateValues,
  type SourcingRuleTimelineRow,
  SourcingRuleValues,
} from '@/schemas/sourcing-rules';
import { ruleIdOf, SOURCING_RULE_LEGEND, toTimelineSegments } from './sourcingRuleBars';

const RULE_OPTIONS = Object.values(SourcingRuleStateValues).map((state) => ({
  value: state,
  label: SOURCING_RULE_STATE_LABELS[state],
}));

// Whose sourcing timeline a table shows: an item's (a row per supplier) or a supplier's (a row per item)
export type SourcingTimelineAxis = 'item' | 'supplier';

// What a workspace that maintains the rules can do on the timeline
export interface SourcingTimelineEditing {
  onRuleClick: (row: SourcingRuleTimelineRow, rule: SourcingRuleSegment) => void;
  onGapClick: (row: SourcingRuleTimelineRow, gap: TimelinePeriod) => void;
  // a row dropped next to another, the rows on screen to name them by
  onMove: (move: RowMove, rows: SourcingRuleTimelineRow[]) => void;
  addAction: React.ReactNode;
}

interface SourcingRuleTimelineTableProps {
  axis: SourcingTimelineAxis;
  query: DataTableQuery<SourcingRuleTimelineRow>;
  slug: string;
  // the query key to refetch once the table's state is saved
  queryKey: readonly unknown[];
  permission: string;
  // the as-of day, and the site where the workspace isn't one
  contextBar: React.ReactNode;
  // absent where the workspace only reads the rules
  editing?: SourcingTimelineEditing;
  rowActions?: (row: SourcingRuleTimelineRow) => React.ReactNode;
  emptyStateConfig?: DataTableEmptyConfig;
}

const LEGEND_NOTE = {
  editable:
    'The first allowed supplier is the preferred one; the rest follow in order. Drag a row by its grip to change the order.',
  readOnly: 'The first allowed supplier is the preferred one; the rest follow in order. The site sets the order.',
};

// Sourcing rules at a site as a timeline: each row one supplier's rules for one item over time, cut where its place in
// that item's order changes (#1 is the preferred supplier). The same table for an item's suppliers and for a
// supplier's items, only its rows' first column and what the workspace may change differing; rows sort by their place
// on the as-of day
export const SourcingRuleTimelineTable: React.FC<SourcingRuleTimelineTableProps> = ({
  axis,
  query,
  slug,
  queryKey,
  permission,
  contextBar,
  editing,
  rowActions,
  emptyStateConfig,
}) => {
  const queryClient = useQueryClient();
  const today = isoTodayDate(useWorkspaceTimeZone());
  // the day the rows on screen were read on (the server's copy of the table's as-of context), marked on the timeline
  const readOn = query.data?.state?.filters.context.find((condition) => condition.field === 'asOf')?.value;
  const asOf = typeof readOn === 'string' && readOn ? readOn : today;

  const columns = useMemo<ColumnDef<SourcingRuleTimelineRow>[]>(() => {
    const lead: ColumnDef<SourcingRuleTimelineRow> =
      axis === 'item'
        ? {
            id: 'supplierName',
            accessorKey: 'supplierName',
            header: 'Supplier',
            size: 240,
            cell: ({ row }) => (
              <div className="min-w-0 text-start">
                <div className="truncate font-medium">{row.original.supplierName}</div>
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                  <span className="font-mono">{row.original.supplierCode}</span>
                  <span>{row.original.unitSymbols.join(' · ')}</span>
                  {!row.original.orderable && <Badge variant="warning">Not orderable yet</Badge>}
                </div>
              </div>
            ),
          }
        : {
            id: 'inventoryItemName',
            accessorKey: 'inventoryItemName',
            header: 'Item',
            size: 240,
            cell: ({ row }) => (
              <div className="min-w-0 text-start">
                <div className="truncate font-medium">{row.original.inventoryItemName}</div>
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                  <span>{row.original.unitSymbols.join(' · ')}</span>
                  {(row.original.siteSourcingRulesRequired || row.original.sourcingRulesRequired) && (
                    <Badge variant="outline">Rules required</Badge>
                  )}
                </div>
              </div>
            ),
          };
    return [
      ...(editing ? [getDragHandleColumn<SourcingRuleTimelineRow>()] : []),
      {
        id: 'position',
        accessorKey: 'positionOnAsOf',
        header: '#',
        size: 72,
        cell: ({ row }) =>
          row.original.positionOnAsOf != null ? (
            <Badge variant={row.original.positionOnAsOf === 1 ? 'default' : 'outline'}>
              #{row.original.positionOnAsOf}
            </Badge>
          ) : row.original.ruleOnAsOf === SourcingRuleValues.BLOCKED ? (
            <Badge variant="destructive">Blocked</Badge>
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
      },
      lead,
      timelineColumn<SourcingRuleTimelineRow>({
        today,
        context: {
          legend: SOURCING_RULE_LEGEND,
          legendNote: editing ? LEGEND_NOTE.editable : LEGEND_NOTE.readOnly,
        },
        marker: { date: asOf, label: 'As of' },
        getSegments: (row) => toTimelineSegments(row.segments),
        getRowLabel: (row) => (axis === 'item' ? row.supplierName : row.inventoryItemName),
        gapLabel: editing ? '+ Add rule' : undefined,
        onSegmentClick:
          editing &&
          ((row, segment) => {
            const ruleId = ruleIdOf(segment.id);
            const rule = row.segments.find((candidate) => candidate.ruleId === ruleId);
            if (rule) editing.onRuleClick(row, rule);
          }),
        onGapClick: editing?.onGapClick,
      }),
      ...(rowActions
        ? [
            {
              id: 'actions',
              header: '',
              enableSorting: false,
              enableHiding: false,
              cell: ({ row }) => rowActions(row.original),
            } satisfies ColumnDef<SourcingRuleTimelineRow>,
          ]
        : []),
    ];
  }, [axis, editing, rowActions, today, asOf]);

  const rulesTable = useDataTable({
    columns,
    query,
    slug,
    label: axis === 'item' ? 'Suppliers' : 'Items',
    getRowId: (row) => row.key,
    enableRowSelection: false,
    // the rows are always read on a day: Today by default, rolling to the new day each time the table is opened
    defaultContext: [
      { field: 'asOf', operator: 'equals', value: today, preset: 'today' },
      timelineWindowCondition(today),
    ],
    // the as-of day, filters, search, sort and page are read by the server: refetch once they are saved
    onStatePush: () => queryClient.invalidateQueries({ queryKey }),
  });

  const [sort] = rulesTable.table.getState().sorting;
  const sortedByOrder = !sort || sort.id === 'position';
  const rows = rulesTable.table.getRowModel().rows.map((row) => row.original);

  return (
    <DataTable
      table={rulesTable}
      mode="tab"
      permission={permission}
      searchConfig={{
        columns: [
          axis === 'item' ? { id: 'supplierName', label: 'Supplier' } : { id: 'inventoryItemName', label: 'Item' },
        ],
        searchAll: true,
      }}
      contextBar={contextBar}
      filters={[
        <SelectFilter key="rule" name="rule" label="Rule" options={RULE_OPTIONS} multiple />,
        <SelectFilter
          key="position"
          name="position"
          label="Position"
          options={SOURCING_RULE_POSITION_OPTIONS}
          multiple
        />,
      ]}
      toolbarActions={editing ? { actions: editing.addAction } : undefined}
      // the order is one item's, so rows move only on an item's timeline
      rowReorder={
        editing && axis === 'item'
          ? {
              onMove: (move) => editing.onMove(move, rows),
              disabledReason: sortedByOrder ? undefined : 'Sort by # to change the order',
              canMove: (row) => row.positionOnAsOf != null,
            }
          : undefined
      }
      emptyStateConfig={emptyStateConfig}
    />
  );
};
