import { SITE_ORDERS } from '@vritti/commerce-permissions/orders';
import { Badge } from '@vritti/quantum-ui/Badge';
import { type ColumnDef, DataTable, RowActions, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { Typography } from '@vritti/quantum-ui/Typography';
import { ArrowLeftRight, CircleCheck, PartyPopper, ScanBarcode } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { useVerifyOrderPick } from '@/hooks/site/orders';
import {
  type OrderPackage,
  type OrderPick,
  type OrderPickLine,
  type OrderPickList,
  orderPickLocations,
} from '@/schemas/orders';
import { ChangeOrderPickDialog } from '../../forms/ChangeOrderPickDialog';
import { amountText, type PackingZone, packingZones } from '../order-packing';

interface NotPackedTableProps {
  orderId: string;
  pickList: OrderPickList;
  target: OrderPackage | null;
  editable: boolean;
}

type NotPackedRow =
  | { kind: 'zone'; id: string; zone: PackingZone }
  | { kind: 'pick'; id: string; line: OrderPickLine; pick: OrderPick; left: number };

// The table's rows: each zone in walking order as a heading, then its picks with stock left to pack. Empty once
// everything is packed, so the table shows that instead
function toRows(zones: PackingZone[]): NotPackedRow[] {
  if (!zones.some((zone) => zone.picks.some((entry) => entry.left > 0))) return [];
  return zones.flatMap((zone): NotPackedRow[] => [
    { kind: 'zone', id: `zone:${zone.key}`, zone },
    ...zone.picks
      .filter((entry) => entry.left > 0)
      .map((entry): NotPackedRow => ({ kind: 'pick', id: entry.pick.allocationId, ...entry })),
  ]);
}

// What is still to pack, grouped by zone in walking order: where to pick it, its lot or serial, how much is left, and
// Pack (the same as scanning it into the target package) or Change Pick
export const NotPackedTable: React.FC<NotPackedTableProps> = ({ orderId, pickList, target, editable }) => {
  const fmt = useFormatters();
  const verifyMutation = useVerifyOrderPick();
  const allSealed = pickList.packages.length > 0 && pickList.packages.every((pkg) => pkg.sealedAt);

  const columns = useMemo<ColumnDef<NotPackedRow>[]>(
    () => [
      {
        id: 'item',
        header: 'Item',
        cell: ({ row }) => {
          const entry = row.original;
          if (entry.kind === 'zone') {
            return (
              <div className="flex items-center gap-2">
                <Typography variant="body2" className="font-medium">
                  {entry.zone.name ?? 'No zone'}
                </Typography>
                {entry.zone.packed >= entry.zone.total ? (
                  <Badge variant="success">
                    <CircleCheck className="size-3" />
                    All packed
                  </Badge>
                ) : (
                  <Typography variant="caption" intent="muted" className="tabular-nums">
                    {fmt.number(entry.zone.packed).primary} / {fmt.number(entry.zone.total).primary} packed
                  </Typography>
                )}
              </div>
            );
          }
          return (
            <div className="pl-4">
              <Typography variant="body2" className="font-medium">
                {entry.pick.name}
              </Typography>
              <Typography variant="caption" intent="muted">
                {entry.line.name === entry.pick.name ? entry.line.code : entry.line.name}
              </Typography>
            </div>
          );
        },
      },
      {
        id: 'location',
        header: 'Bin',
        cell: ({ row }) =>
          row.original.kind === 'pick' ? (
            <StringCell value={row.original.pick.locationPath ?? row.original.pick.locationName} />
          ) : null,
      },
      {
        id: 'tracking',
        header: 'Lot / Serial',
        cell: ({ row }) => {
          if (row.original.kind !== 'pick') return null;
          const { pick } = row.original;
          if (pick.serialNumber) return <StringCell value={`SN ${pick.serialNumber}`} mono />;
          return <StringCell value={pick.lotNumber ? `Lot ${pick.lotNumber}` : null} mono />;
        },
      },
      {
        id: 'left',
        header: 'Left to Pack',
        cell: ({ row }) =>
          row.original.kind === 'pick' ? (
            <span className="tabular-nums">
              {amountText(fmt, row.original.left, row.original.pick.uomSymbol)}
              <span className="text-muted-foreground"> of {fmt.number(row.original.pick.quantity).primary}</span>
            </span>
          ) : null,
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          if (row.original.kind !== 'pick') return null;
          const { line, pick } = row.original;
          return (
            <RowActions
              disabledAll={!editable}
              actions={[
                {
                  id: 'pack',
                  icon: ScanBarcode,
                  label: target ? `Pack into Package ${target.sequence}` : 'Pack',
                  permission: SITE_ORDERS.edit,
                  // A serial-numbered unit is packed by scanning its number, so the right unit goes in
                  disabled: !target || !!pick.serialId || verifyMutation.isPending,
                  disabledTip: pick.serialId
                    ? 'Scan the serial number'
                    : target
                      ? undefined
                      : 'Choose an open package first',
                  onClick: () =>
                    target &&
                    verifyMutation.mutate({ id: orderId, allocationId: pick.allocationId, packageId: target.id }),
                },
                {
                  id: 'change',
                  icon: ArrowLeftRight,
                  label: 'Change Pick',
                  permission: SITE_ORDERS.edit,
                  disabled: pick.packedQuantity > 0,
                  disabledTip: 'Take it out of its package first',
                  dialog: {
                    title: 'Change Pick',
                    description: pick.serialId
                      ? 'Pick another unit of this item. The unit set aside now is freed.'
                      : 'Pick this item from another location or lot. The stock set aside now is freed.',
                    content: (close) => (
                      <ChangeOrderPickDialog
                        orderId={orderId}
                        locations={orderPickLocations(line, pick)}
                        pick={pick}
                        onSuccess={close}
                        onCancel={close}
                      />
                    ),
                  },
                },
              ]}
            />
          );
        },
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [fmt, editable, orderId, target, verifyMutation.isPending, verifyMutation.mutate],
  );

  const rows = useMemo(() => toRows(packingZones(pickList.lines)), [pickList.lines]);
  const notPackedTable = useDataTable({
    columns,
    query: { data: { result: rows, count: rows.length }, isLoading: false },
    slug: 'commerce-site-order-not-packed',
    label: 'pick',
    getRowId: (row) => row.id,
    enableRowSelection: false,
    enableSorting: false,
  });

  return (
    <DataTable
      table={notPackedTable}
      mode="compact"
      permission={SITE_ORDERS.view}
      emptyStateConfig={{
        icon: PartyPopper,
        title: 'Everything is packed',
        description: allSealed
          ? 'Every package is sealed. Complete Packing to send the order on.'
          : 'Open each package and seal it to complete packing.',
      }}
    />
  );
};
