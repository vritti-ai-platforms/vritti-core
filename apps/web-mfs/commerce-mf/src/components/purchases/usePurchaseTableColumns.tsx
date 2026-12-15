import { type ColumnDef, RowActions, StringCell } from '@vritti/quantum-ui/DataTable';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { SegmentedProgress, SegmentedProgressKey } from '@vritti/quantum-ui/SegmentedProgress';
import { Typography } from '@vritti/quantum-ui/Typography';
import { Eye } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import type { PurchaseRaisedBySite, PurchaseTableRow } from '@/schemas/purchases';
import { PurchaseStatusBadge } from './PurchaseStatusBadge';
import { PurchaseSummaryBadge } from './PurchaseSummaryBadge';
import { PURCHASE_PROGRESS, purchaseProgressCaption } from './purchaseState';

interface PurchaseTableColumnsOptions {
  viewPermission: string;
  // Whether a column names who raised each purchase: a site, or the purchasing organization
  showRaisedBy: boolean;
  onView: (purchase: PurchaseTableRow) => void;
}

// Who raised a purchase: the site with its code, or the purchasing organization
export const RaisedByCell: React.FC<{ raisedBySite: PurchaseRaisedBySite | null }> = ({ raisedBySite }) =>
  raisedBySite ? (
    <div className="flex flex-col items-center">
      <span>{raisedBySite.name}</span>
      <StringCell value={raisedBySite.code} mono className="text-xs text-muted-foreground" />
    </div>
  ) : (
    <Typography variant="body2" intent="muted">
      Purchasing org
    </Typography>
  );

// The columns of a purchases list: its number, who raised it when asked, its progress with summary and status, and a
// View action opening it
export function usePurchaseTableColumns({
  viewPermission,
  showRaisedBy,
  onView,
}: PurchaseTableColumnsOptions): ColumnDef<PurchaseTableRow>[] {
  const fmt = useFormatters();
  return useMemo<ColumnDef<PurchaseTableRow>[]>(
    () => [
      {
        accessorKey: 'purchaseNumber',
        header: 'Purchase',
        cell: ({ row }) => <StringCell value={row.original.purchaseNumber} mono />,
        enableSorting: true,
        size: 200,
      },
      ...(showRaisedBy
        ? [
            {
              id: 'raisedBy',
              header: 'Raised By',
              size: 180,
              enableSorting: false,
              cell: ({ row }) => <RaisedByCell raisedBySite={row.original.raisedBySite} />,
            } satisfies ColumnDef<PurchaseTableRow>,
          ]
        : []),
      {
        id: 'progress',
        header: () => (
          <div className="flex flex-col items-center gap-1">
            <span>Progress</span>
            <SegmentedProgressKey
              items={PURCHASE_PROGRESS.segments}
              trackLabel={PURCHASE_PROGRESS.track.label}
              className="justify-center font-normal"
            />
          </div>
        ),
        size: 420,
        meta: { grow: true, label: 'Progress' },
        cell: ({ row }) => (
          <div className="flex min-w-32 flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <PurchaseSummaryBadge purchase={row.original} />
              <Typography variant="caption" intent="muted">
                Created {fmt.date(row.original.createdAt).primary}
              </Typography>
            </div>
            <SegmentedProgress
              trackLabel={PURCHASE_PROGRESS.track.label}
              segments={PURCHASE_PROGRESS.segments.map(({ key, label }) => ({
                key,
                label,
                value: row.original.progress.segments[key],
              }))}
            />
            <div className="flex items-center justify-between gap-2">
              <Typography variant="caption" intent="muted">
                {purchaseProgressCaption(row.original.progress, fmt)}
              </Typography>
              <PurchaseStatusBadge purchase={row.original} />
            </div>
          </div>
        ),
        enableSorting: false,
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
                permission: viewPermission,
                onClick: () => onView(row.original),
              },
            ]}
          />
        ),
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [fmt, viewPermission, showRaisedBy, onView],
  );
}
