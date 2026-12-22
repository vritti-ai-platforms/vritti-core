import { type ColumnDef, RowActions, StringCell } from '@vritti/quantum-ui/DataTable';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { SegmentedProgress, SegmentedProgressKey } from '@vritti/quantum-ui/SegmentedProgress';
import { Typography } from '@vritti/quantum-ui/Typography';
import { Eye } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { type PurchaseOwner, PurchaseOwnerScopeValues, type PurchaseTableRow } from '@/schemas/purchases';
import { PurchaseStatusBadge } from './PurchaseStatusBadge';
import { PurchaseSummaryBadge } from './PurchaseSummaryBadge';
import { PURCHASE_PROGRESS, purchaseProgressCaption } from './purchaseState';

interface PurchaseTableColumnsOptions {
  viewPermission: string;
  // Whether a column names who owns each purchase: a site, or the purchasing organization
  showOwner: boolean;
  onView: (purchase: PurchaseTableRow) => void;
}

// Who owns a purchase — its site, with its code, or the purchasing organization — by name
export const OwnerCell: React.FC<{ owner: PurchaseOwner }> = ({ owner }) => (
  <div className="flex flex-col items-center">
    <span>{owner.name}</span>
    {owner.scope === PurchaseOwnerScopeValues.SITE && (
      <StringCell value={owner.code} mono className="text-xs text-muted-foreground" />
    )}
  </div>
);

// The columns of a purchases list: its number with the purchasing groups its items are bought by, who owns it when
// asked, its progress with summary and status, and a View action opening it
export function usePurchaseTableColumns({
  viewPermission,
  showOwner,
  onView,
}: PurchaseTableColumnsOptions): ColumnDef<PurchaseTableRow>[] {
  const fmt = useFormatters();
  return useMemo<ColumnDef<PurchaseTableRow>[]>(
    () => [
      {
        accessorKey: 'purchaseNumber',
        header: 'Purchase',
        cell: ({ row }) => (
          <div className="flex flex-col items-center">
            <StringCell value={row.original.purchaseNumber} mono />
            {row.original.purchasingGroups.length > 0 && (
              <Typography variant="caption" intent="muted" align="center">
                {row.original.purchasingGroups.map((group) => group.name).join(', ')}
              </Typography>
            )}
          </div>
        ),
        enableSorting: true,
        size: 200,
      },
      ...(showOwner
        ? [
            {
              id: 'owner',
              header: 'Owner',
              size: 180,
              enableSorting: false,
              cell: ({ row }) => <OwnerCell owner={row.original.owner} />,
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
    [fmt, viewPermission, showOwner, onView],
  );
}
