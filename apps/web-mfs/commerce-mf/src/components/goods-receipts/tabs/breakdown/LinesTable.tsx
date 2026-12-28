import { useQueryClient } from '@tanstack/react-query';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  DataTable,
  NumberCell,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog, useFormatters } from '@vritti/quantum-ui/hooks';
import { ClipboardList, Eye, PackageCheck, Pencil, Plus, Trash2 } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { useBatchUnit } from '@/components/inventory-items/useBatchUnit';
import { asksForPieces, piecesText } from '@/schemas/batch-size';
import type { GoodsReceiptLineTableRow } from '@/schemas/goods-receipts';
import { type InventoryTracking, InventoryTrackingValues } from '@/schemas/inventory-items';
import type { GoodsReceiptsBinding } from '../../bindings';
import { AddLineForm } from './forms/AddLineForm';
import { EditLineForm } from './forms/EditLineForm';

type LinesScope =
  | { kind: 'item'; itemId: string; inventoryItemId: string }
  | { kind: 'lot'; itemId: string; inventoryItemId: string; lotId: string };

interface LinesTableProps {
  binding: GoodsReceiptsBinding;
  goodsReceiptId: string;
  scope: LinesScope;
  tracking: InventoryTracking;
  isDraft: boolean;
  // The unit the item is received in
  uomId: string;
  uomSymbol: string;
  decimals: number;
  undistributedQty: number;
  onSelectLine?: (lineId: string | null) => void;
}

// The lines an item's or a lot's accepted quantity is put away in; serial-tracked lines open their serials, others are
// edited in place
export const LinesTable: React.FC<LinesTableProps> = ({
  binding,
  goodsReceiptId,
  scope,
  tracking,
  isDraft,
  uomId,
  uomSymbol,
  decimals,
  undistributedQty,
  onSelectLine,
}) => {
  const { permissions } = binding;
  const fmt = useFormatters();
  const queryClient = useQueryClient();
  const addLineDialog = useDialog();
  const lotId = scope.kind === 'lot' ? scope.lotId : null;

  const itemLines = binding.useLinesTable(goodsReceiptId, scope.kind === 'item' ? scope.itemId : null);
  const lotLines = binding.useLotLinesTable(goodsReceiptId, scope.itemId, lotId);
  const linesTableQuery = scope.kind === 'item' ? itemLines : lotLines;
  const removeLineMutation = binding.useRemoveLine(goodsReceiptId, scope.itemId);

  const batchUnit = useBatchUnit(scope.inventoryItemId);
  const byPieces = asksForPieces(batchUnit, uomId);

  const isSerialTracked =
    tracking === InventoryTrackingValues.SERIAL || tracking === InventoryTrackingValues.LOT_SERIAL;

  const columns = useMemo<ColumnDef<GoodsReceiptLineTableRow>[]>(
    () => [
      {
        accessorKey: 'locationName',
        header: 'Location',
        cell: ({ row }) => <StringCell value={row.original.locationName} />,
        enableSorting: true,
      },
      {
        accessorKey: 'locationPath',
        header: 'Path',
        cell: ({ row }) => <StringCell value={row.original.locationPath} className="text-xs text-muted-foreground" />,
        enableSorting: false,
      },
      {
        accessorKey: 'quantity',
        header: 'Quantity',
        cell: ({ row }) => {
          const { quantity, primaryUomQty, pieces, display } = row.original;
          const isCrossUom = primaryUomQty !== quantity;
          return (
            <span className="font-mono">
              <NumberCell value={quantity} /> {uomSymbol}
              {isCrossUom && (
                <span className="text-xs text-muted-foreground"> ({fmt.quantity(display.primaryUomQty).primary})</span>
              )}
              {byPieces && batchUnit && pieces !== null && (
                <span className="text-xs text-muted-foreground"> · {piecesText(pieces, batchUnit.symbol)}</span>
              )}
            </span>
          );
        },
        enableSorting: true,
      },
      ...(isSerialTracked
        ? [
            {
              id: 'serials',
              header: 'Serials',
              cell: ({ row }) => (
                <Badge variant={row.original.isBalanced ? 'success' : 'warning'}>
                  {row.original.lineItemsCount}/{row.original.quantity}
                </Badge>
              ),
            } satisfies ColumnDef<GoodsReceiptLineTableRow>,
          ]
        : []),
      ...((isSerialTracked && onSelectLine) || (!isSerialTracked && isDraft)
        ? [
            {
              id: 'actions',
              header: '',
              cell: ({ row }) =>
                isSerialTracked ? (
                  <RowActions
                    actions={[{ id: 'view', icon: Eye, label: 'View', onClick: () => onSelectLine?.(row.original.id) }]}
                  />
                ) : (
                  <RowActions
                    actions={[
                      {
                        id: 'edit',
                        icon: Pencil,
                        label: 'Edit',
                        permission: permissions.edit,
                        dialog: {
                          title: 'Edit Line',
                          description: 'Update the storage location or quantity for this line.',
                          content: (close) => (
                            <EditLineForm
                              binding={binding}
                              goodsReceiptId={goodsReceiptId}
                              itemId={scope.itemId}
                              inventoryItemId={scope.inventoryItemId}
                              line={row.original}
                              tracking={tracking}
                              decimals={decimals}
                              byPieces={byPieces}
                              undistributedQty={undistributedQty}
                              onSuccess={close}
                              onCancel={close}
                            />
                          ),
                        },
                      },
                      {
                        id: 'remove',
                        icon: Trash2,
                        label: 'Remove',
                        variant: 'destructive',
                        permission: permissions.edit,
                        confirm: {
                          title: `Remove the line at ${row.original.locationName ?? 'this location'}?`,
                          description: `The line at ${row.original.locationName ?? 'this location'} and any serials added under it will be removed.`,
                        },
                        onClick: () => removeLineMutation.mutateAsync(row.original.id),
                      },
                    ]}
                  />
                ),
              enableSorting: false,
              enableHiding: false,
            } satisfies ColumnDef<GoodsReceiptLineTableRow>,
          ]
        : []),
    ],
    [
      binding,
      permissions.edit,
      isSerialTracked,
      isDraft,
      onSelectLine,
      uomSymbol,
      tracking,
      scope.itemId,
      scope.inventoryItemId,
      goodsReceiptId,
      decimals,
      byPieces,
      batchUnit,
      undistributedQty,
      removeLineMutation.mutateAsync,
      fmt,
    ],
  );

  const linesTable = useDataTable({
    columns,
    query: linesTableQuery,
    slug:
      scope.kind === 'lot'
        ? binding.lotLinesTableSlug(goodsReceiptId, scope.itemId, scope.lotId)
        : binding.linesTableSlug(goodsReceiptId, scope.itemId),
    label: 'line',
    enableRowSelection: false,
    onStatePush: () =>
      queryClient.invalidateQueries({
        queryKey:
          scope.kind === 'lot'
            ? binding.lotLinesTableKey(goodsReceiptId, scope.itemId, scope.lotId)
            : binding.linesTableKey(goodsReceiptId, scope.itemId),
      }),
  });

  const addLineAction = isDraft && (
    <Button
      shortcut="n"
      size="sm"
      permission={permissions.edit}
      startAdornment={<Plus className="size-4" />}
      onClick={addLineDialog.open}
    >
      Add Line
    </Button>
  );

  return (
    <div className="space-y-3">
      <DataTable
        table={linesTable}
        mode="compact"
        permission={permissions.view}
        toolbarActions={{ actions: addLineAction }}
        emptyStateConfig={{
          icon: ClipboardList,
          title: 'No lines yet',
          description:
            scope.kind === 'item'
              ? 'Distribute the accepted quantity across storage locations.'
              : 'Add a line to start putting this lot away.',
          action: addLineAction,
        }}
      />

      <Dialog
        handle={addLineDialog}
        icon={PackageCheck}
        title="Add Line"
        description={
          isSerialTracked
            ? 'Pick a storage location for this line. Quantity is derived from the serials you add.'
            : 'Distribute the accepted stock across a storage location.'
        }
        content={(close) => (
          <AddLineForm
            binding={binding}
            goodsReceiptId={goodsReceiptId}
            itemId={scope.itemId}
            inventoryItemId={scope.inventoryItemId}
            goodsReceiptLotId={lotId}
            tracking={tracking}
            decimals={decimals}
            byPieces={byPieces}
            undistributedQty={undistributedQty}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
    </div>
  );
};
