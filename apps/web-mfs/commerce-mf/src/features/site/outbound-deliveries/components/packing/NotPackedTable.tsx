import { useQueryClient } from '@tanstack/react-query';
import { SITE_OUTBOUND_DELIVERIES } from '@vritti/commerce-permissions/outbound-deliveries';
import { type ColumnDef, DataTable, RowActions, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { Typography } from '@vritti/quantum-ui/Typography';
import { ArrowLeftRight, PartyPopper, Scale, ScanBarcode } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import {
  OUTBOUND_DELIVERY_NOT_PACKED_TABLE_KEY,
  useOutboundDeliveryNotPackedTable,
  useVerifyOutboundDeliveryPick,
} from '@/hooks/site/outbound-deliveries';
import {
  type OutboundDeliveryNotPackedRow,
  type OutboundDeliveryPackage,
  type OutboundDeliveryPick,
  type OutboundDeliveryPickList,
  type OutboundDeliveryPickLocation,
  outboundDeliveryPickLocations,
} from '@/schemas/outbound-deliveries';
import { ChangeOutboundDeliveryPickDialog } from '../../forms/packing/ChangeOutboundDeliveryPickDialog';
import { WeighOutboundDeliveryPickDialog } from '../../forms/packing/WeighOutboundDeliveryPickDialog';
import { amountText } from '../outbound-delivery-packing';

interface NotPackedTableProps {
  deliveryId: string;
  pickList: OutboundDeliveryPickList;
  target: OutboundDeliveryPackage | null;
  editable: boolean;
  // Shown in the table's toolbar, before its own controls
  toolbarActions?: React.ReactNode;
  // Shown under the empty message once the delivery is packed and waiting for its courier
  emptyAction?: React.ReactNode;
}

interface ChangeablePick {
  pick: OutboundDeliveryPick;
  locations: OutboundDeliveryPickLocation[];
}

// What is still to pack, in walking order: where to pick it, its lot or serial, how much is left, and Pack (the same
// as scanning it into the target package) or Change Pick
export const NotPackedTable: React.FC<NotPackedTableProps> = ({
  deliveryId,
  pickList,
  target,
  editable,
  toolbarActions,
  emptyAction,
}) => {
  const fmt = useFormatters();
  const queryClient = useQueryClient();
  const verifyMutation = useVerifyOutboundDeliveryPick();
  const notPackedTableQuery = useOutboundDeliveryNotPackedTable(deliveryId);
  const allSealed = pickList.packages.length > 0 && pickList.packages.every((pkg) => pkg.sealedAt);

  // Change Pick needs the pick and the places its item is stored, which only the pick list carries
  const changeable = useMemo(() => {
    const byAllocation = new Map<string, ChangeablePick>();
    for (const line of pickList.lines) {
      for (const pick of line.picks) {
        byAllocation.set(pick.allocationId, { pick, locations: outboundDeliveryPickLocations(line, pick) });
      }
    }
    return byAllocation;
  }, [pickList.lines]);

  const columns = useMemo<ColumnDef<OutboundDeliveryNotPackedRow>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Item',
        enableSorting: true,
        meta: { grow: true, label: 'Item' },
        cell: ({ row }) => (
          <div>
            <Typography variant="body2" className="font-medium">
              {row.original.name}
            </Typography>
            {row.original.lineName !== row.original.name && (
              <Typography variant="caption" intent="muted">
                {row.original.lineName}
              </Typography>
            )}
          </div>
        ),
      },
      {
        accessorKey: 'locationName',
        header: 'Bin',
        enableSorting: true,
        cell: ({ row }) => <StringCell value={row.original.locationPath ?? row.original.locationName} />,
      },
      {
        id: 'tracking',
        header: 'Lot / Serial',
        enableSorting: false,
        cell: ({ row }) => {
          const { serialNumber, lotNumber } = row.original;
          if (serialNumber) return <StringCell value={`SN ${serialNumber}`} mono />;
          return <StringCell value={lotNumber ? `Lot ${lotNumber}` : null} mono />;
        },
      },
      {
        accessorKey: 'leftQuantity',
        header: 'Left to Pack',
        enableSorting: true,
        cell: ({ row }) => (
          <span className="tabular-nums">
            {amountText(fmt, row.original.leftQuantity, row.original.uomSymbol)}
            <span className="text-muted-foreground"> of {fmt.number(row.original.quantity).primary}</span>
            {row.original.weighedQuantity !== null && (
              <Typography variant="caption" intent="muted">
                {amountText(fmt, row.original.weighedQuantity, row.original.weighedUomSymbol)}
              </Typography>
            )}
          </span>
        ),
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          const entry = row.original;
          const change = changeable.get(entry.allocationId);
          return (
            <RowActions
              disabledAll={!editable}
              actions={[
                {
                  id: 'pack',
                  icon: ScanBarcode,
                  label: target ? `Pack into Package ${target.sequence}` : 'Pack',
                  permission: SITE_OUTBOUND_DELIVERIES.edit,
                  // A serial-numbered unit is packed by scanning its number, so the right unit goes in
                  disabled: !target || !!entry.serialId || verifyMutation.isPending,
                  disabledTip: entry.serialId
                    ? 'Scan the serial number'
                    : target
                      ? undefined
                      : 'Choose an open package first',
                  onClick: () =>
                    target &&
                    verifyMutation.mutate({ id: deliveryId, allocationId: entry.allocationId, packageId: target.id }),
                },
                {
                  id: 'weigh',
                  icon: Scale,
                  label: 'Weigh',
                  permission: SITE_OUTBOUND_DELIVERIES.edit,
                  hidden: entry.weighedQuantity === null,
                  dialog: {
                    title: `Weigh ${entry.name}`,
                    description: `${amountText(fmt, entry.quantity, entry.uomSymbol)}${entry.lotNumber ? ` of lot ${entry.lotNumber}` : ''}`,
                    content: (close) => (
                      <WeighOutboundDeliveryPickDialog
                        deliveryId={deliveryId}
                        pick={entry}
                        onSuccess={close}
                        onCancel={close}
                      />
                    ),
                  },
                },
                {
                  id: 'change',
                  icon: ArrowLeftRight,
                  label: 'Change Pick',
                  permission: SITE_OUTBOUND_DELIVERIES.edit,
                  // The pick list lags a row only while it refreshes after a change
                  disabled: entry.packedQuantity > 0 || !change,
                  disabledTip:
                    entry.packedQuantity > 0 ? 'Take it out of its package first' : 'Refreshing the pick list',
                  dialog: {
                    title: 'Change Pick',
                    description: entry.serialId
                      ? 'Pick another unit of this item. The unit set aside now is freed.'
                      : 'Pick this item from another location or lot. The stock set aside now is freed.',
                    content: (close) =>
                      change && (
                        <ChangeOutboundDeliveryPickDialog
                          deliveryId={deliveryId}
                          locations={change.locations}
                          pick={change.pick}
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
    [fmt, editable, deliveryId, target, changeable, verifyMutation.isPending, verifyMutation.mutate],
  );

  const notPackedTable = useDataTable({
    columns,
    query: notPackedTableQuery,
    slug: 'commerce-site-outbound-delivery-not-packed',
    label: 'pick',
    getRowId: (row) => row.allocationId,
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: OUTBOUND_DELIVERY_NOT_PACKED_TABLE_KEY(deliveryId) }),
  });

  return (
    <DataTable
      table={notPackedTable}
      mode="fill"
      permission={SITE_OUTBOUND_DELIVERIES.view}
      toolbarActions={toolbarActions ? { actions: toolbarActions } : undefined}
      searchConfig={{
        columns: [
          { id: 'name', label: 'Item' },
          { id: 'sku', label: 'SKU' },
          { id: 'lineName', label: 'Order Line' },
          { id: 'lotNumber', label: 'Lot' },
          { id: 'serialNumber', label: 'Serial Number' },
        ],
        searchAll: true,
      }}
      emptyStateConfig={{
        icon: PartyPopper,
        title: 'Everything is packed',
        description: emptyAction
          ? 'The packages wait in their shipping areas for the courier.'
          : allSealed
            ? 'Every package is sealed. Complete Packing to send the outbound delivery on.'
            : 'Open each package and seal it to complete packing.',
        action: emptyAction,
      }}
    />
  );
};
