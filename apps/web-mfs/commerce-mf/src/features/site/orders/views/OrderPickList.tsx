import { SITE_ORDERS } from '@vritti/commerce-permissions/orders';
import { Alert } from '@vritti/quantum-ui/Alert';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  DataTable,
  DateCell,
  DateTimeCell,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useBarcodeScanner, useDialog, useFormatters } from '@vritti/quantum-ui/hooks';
import { formatHotkey, KbdGroup } from '@vritti/quantum-ui/Kbd';
import { ScanBarcodeButton } from '@vritti/quantum-ui/ScanBarcodeButton';
import {
  ArrowLeftRight,
  CircleCheck,
  Keyboard,
  PackageCheck,
  PackagePlus,
  ScanBarcode,
  Trash2,
  Undo2,
} from 'lucide-react';
import type React from 'react';
import { useMemo, useState } from 'react';
import {
  useOrderPickList,
  useRemoveOrderPackaging,
  useUnverifyOrderPick,
  useVerifyOrderPick,
} from '@/hooks/site/orders';
import {
  type OrderDetail,
  type OrderPackaging,
  type OrderPick,
  type OrderPickLine,
  type OrderPickList as OrderPickListData,
  type OrderPickLocation,
  orderPickLocations,
  orderPickProgress,
} from '@/schemas/orders';
import { AddOrderPackagingDialog } from '../forms/AddOrderPackagingDialog';
import { ChangeOrderPickDialog } from '../forms/ChangeOrderPickDialog';
import { VerifyOrderPickDialog } from '../forms/VerifyOrderPickDialog';

interface OrderPickListProps {
  order: OrderDetail;
  // The step's actions, shown in the table's toolbar
  actions?: React.ReactNode;
  // True on the step the order is on, while its stock is being packed; elsewhere the list is read-only
  editable?: boolean;
}

// One row of the pick list: a place to pick one line's stock from, a line with nothing set aside for it, or
// packaging material the order goes out in
interface PickRow {
  id: string;
  // Missing for packaging, which belongs to the order as a whole
  line?: OrderPickLine;
  // Missing when the line has no stock set aside, or nothing to pick
  pick?: OrderPick;
  // Every place the pick's item is stored, for moving the pick
  locations: OrderPickLocation[];
}

function toRows(pickList: OrderPickListData | undefined): PickRow[] {
  if (!pickList) return [];
  return [
    ...pickList.lines.flatMap((line): PickRow[] =>
      line.picks.length === 0
        ? [{ id: line.itemId, line, locations: [] }]
        : line.picks.map((pick) => ({
            id: pick.allocationId,
            line,
            pick,
            locations: orderPickLocations(line, pick),
          })),
    ),
    ...pickList.packaging.map(
      (packaging: OrderPackaging): PickRow => ({
        id: packaging.allocationId,
        pick: packaging,
        locations: packaging.locations,
      }),
    ),
  ];
}

// The pick list: the stock set aside for each line of the order, with where it is stored, for whoever packs it
export const OrderPickList = ({ order, actions, editable = false }: OrderPickListProps) => {
  const pickListQuery = useOrderPickList(order.id);
  const fmt = useFormatters();
  const changeDialog = useDialog();
  // The pick being moved to other stock
  const [changing, setChanging] = useState<PickRow | null>(null);
  const serialDialog = useDialog();
  const packagingDialog = useDialog();
  // A pick can move, and be verified, only while it is being packed: on this step, with its stock still on the shelf
  const canChange = editable;

  const verifyMutation = useVerifyOrderPick();
  const unverifyMutation = useUnverifyOrderPick();
  const removePackagingMutation = useRemoveOrderPackaging();
  // Each scan verifies the pick its code stands for: a serial number, a lot number or the item's SKU
  const scanner = useBarcodeScanner({
    mutation: verifyMutation,
    toVariables: (code) => ({ id: order.id, code }),
    enabled: canChange,
  });
  const progress = orderPickProgress(pickListQuery.data?.lines ?? []);

  const columns = useMemo<ColumnDef<PickRow>[]>(
    () => [
      {
        id: 'item',
        header: 'Item',
        cell: ({ row }) => {
          const { line, pick } = row.original;
          if (!line) {
            return (
              <div>
                <span className="font-medium">{pick?.name}</span>
                <p className="text-muted-foreground text-xs">Packaging</p>
              </div>
            );
          }
          return (
            <div>
              <span className="font-medium">{pick?.name ?? line.name}</span>
              <p className="text-muted-foreground text-xs">
                {pick ? line.name : line.code}
                {line.allocatedQuantity < line.quantity && (
                  <span className="ml-1.5 font-medium text-destructive">
                    {line.allocatedQuantity} of {line.quantity} in stock
                  </span>
                )}
              </p>
            </div>
          );
        },
      },
      {
        id: 'quantity',
        header: 'Pick',
        cell: ({ row }) => {
          const { pick } = row.original;
          if (!pick) return <span className="text-muted-foreground">—</span>;
          return (
            <span className="font-mono">
              {fmt.number(pick.quantity).primary}
              {pick.uomSymbol ? ` ${pick.uomSymbol}` : ''}
            </span>
          );
        },
      },
      {
        id: 'location',
        header: 'Location',
        cell: ({ row }) => {
          const { line, pick } = row.original;
          if (pick) return pick.locationPath ?? pick.locationName;
          return (
            <span className="text-muted-foreground text-sm">
              {line?.components.length === 0 ? 'Nothing to pick' : 'No stock set aside at this store'}
            </span>
          );
        },
      },
      {
        id: 'lotNumber',
        header: 'Lot',
        cell: ({ row }) => row.original.pick?.lotNumber ?? <span className="text-muted-foreground">—</span>,
      },
      {
        id: 'expiryDate',
        header: 'Expiry',
        cell: ({ row }) =>
          row.original.pick?.expiryDate ? (
            <DateCell value={row.original.pick.expiryDate} />
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
      },
      {
        id: 'serialNumber',
        header: 'Serial No',
        cell: ({ row }) =>
          row.original.pick?.serialNumber ? (
            <StringCell value={row.original.pick.serialNumber} mono />
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
      },
      {
        id: 'verifiedAt',
        header: 'Verified',
        cell: ({ row }) =>
          row.original.pick?.verifiedAt ? (
            <DateTimeCell value={row.original.pick.verifiedAt} />
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
      },
      {
        id: 'actions',
        header: '',
        // Always drawn, so the buttons stay where staff expect them; they are disabled once the stock is packed, or
        // on a step the order has left
        cell: ({ row }) =>
          row.original.pick ? (
            <RowActions
              disabledAll={!canChange || !!row.original.pick.packedAt || !!row.original.pick.issuedAt}
              actions={[
                // Packaging is not checked pick by pick. A serial-numbered unit is verified by its number,
                // scanned or typed; any other pick on sight
                ...(!row.original.line
                  ? []
                  : row.original.pick.verifiedAt
                    ? [
                        {
                          id: 'unverify',
                          icon: Undo2,
                          label: 'Undo Verify',
                          permission: SITE_ORDERS.edit,
                          onClick: () =>
                            unverifyMutation.mutate({
                              id: order.id,
                              allocationId: row.original.id,
                            }),
                        },
                      ]
                    : row.original.pick.serialId
                      ? [
                          {
                            id: 'enter-serial',
                            icon: Keyboard,
                            label: 'Enter Serial',
                            permission: SITE_ORDERS.edit,
                            onClick: serialDialog.open,
                          },
                        ]
                      : [
                          {
                            id: 'verify',
                            icon: CircleCheck,
                            label: 'Verify',
                            permission: SITE_ORDERS.edit,
                            onClick: () =>
                              verifyMutation.mutate({
                                id: order.id,
                                allocationId: row.original.id,
                              }),
                          },
                        ]),
                {
                  id: 'change',
                  icon: ArrowLeftRight,
                  label: 'Change',
                  permission: SITE_ORDERS.edit,
                  onClick: () => {
                    setChanging(row.original);
                    changeDialog.open();
                  },
                },
                ...(row.original.line
                  ? []
                  : [
                      {
                        id: 'remove',
                        icon: Trash2,
                        label: 'Remove',
                        variant: 'destructive' as const,
                        permission: SITE_ORDERS.edit,
                        confirm: {
                          title: 'Remove this packaging?',
                          description: 'Its stock is no longer held for this order.',
                          confirmLabel: 'Remove',
                          variant: 'destructive' as const,
                        },
                        onClick: () =>
                          removePackagingMutation.mutate({
                            id: order.id,
                            allocationId: row.original.id,
                          }),
                      },
                    ]),
              ]}
            />
          ) : null,
        enableSorting: false,
        enableHiding: false,
      } satisfies ColumnDef<PickRow>,
    ],
    [
      fmt,
      canChange,
      changeDialog.open,
      serialDialog.open,
      order.id,
      verifyMutation.mutate,
      unverifyMutation.mutate,
      removePackagingMutation.mutate,
    ],
  );

  const rows = useMemo(() => toRows(pickListQuery.data), [pickListQuery.data]);
  const packingTable = useDataTable({
    columns,
    query: { data: { result: rows, count: rows.length }, isLoading: pickListQuery.isLoading },
    slug: 'commerce-site-order-packing',
    label: 'pick',
    enableRowSelection: false,
    enableSorting: false,
  });

  return (
    <>
      <Dialog
        handle={changeDialog}
        icon={ArrowLeftRight}
        title="Change Pick"
        description={
          changing?.pick?.serialId
            ? 'Pick another unit of this item. The unit set aside now is freed.'
            : 'Pick this item from another location or lot. The stock set aside now is freed.'
        }
        content={(close) =>
          changing?.pick ? (
            <ChangeOrderPickDialog
              orderId={order.id}
              locations={changing.locations}
              pick={changing.pick}
              onSuccess={close}
              onCancel={close}
            />
          ) : null
        }
      />
      <Dialog
        handle={serialDialog}
        icon={Keyboard}
        title="Enter Serial Number"
        description="Type the serial number printed on the unit you picked. It must be one set aside for this order."
        content={(close) => <VerifyOrderPickDialog orderId={order.id} onSuccess={close} onCancel={close} />}
      />
      <Dialog
        handle={packagingDialog}
        icon={PackagePlus}
        title="Add Packaging"
        description="Choose the packaging material this order goes out in. Its stock is held for the order and leaves with it."
        content={(close) => <AddOrderPackagingDialog orderId={order.id} onSuccess={close} onCancel={close} />}
      />
      {scanner.isActive && (
        <Alert
          variant="info"
          icon={<ScanBarcode className="size-4" />}
          title="Scan Mode Active"
          description={`Point your scanner at a serial number, lot number or item code — each scan verifies a pick on this list. Press ${formatHotkey(scanner.toggleShortcut).display} to toggle or ${formatHotkey(scanner.exitShortcut).display} to exit.`}
          action={
            <Button
              size="sm"
              variant="outline"
              onClick={scanner.disable}
              endAdornment={<KbdGroup shortcut={scanner.exitShortcut} />}
            >
              Exit
            </Button>
          }
        />
      )}
      <DataTable
        table={packingTable}
        mode="stepper"
        toolbarActions={{
          actions: (
            <div className="flex flex-wrap items-center justify-end gap-2">
              {progress.total > 0 && (
                <Badge variant={progress.verified === progress.total ? 'success' : 'warning'}>
                  Verified {progress.verified}/{progress.total}
                </Badge>
              )}
              {/* Disabled rather than hidden on a step the order has left, where the stock is no longer on the shelf */}
              <ScanBarcodeButton scanner={scanner} disabled={!canChange || progress.verified === progress.total} />
              <Button
                size="sm"
                variant="outline"
                startAdornment={<PackagePlus className="size-4" />}
                permission={SITE_ORDERS.edit}
                disabled={!canChange}
                onClick={packagingDialog.open}
              >
                Add Packaging
              </Button>
              {actions}
            </div>
          ),
        }}
        permission={SITE_ORDERS.view}
        emptyStateConfig={{
          icon: PackageCheck,
          title: 'No items',
          description: 'This order has no items to pack.',
        }}
      />
    </>
  );
};
