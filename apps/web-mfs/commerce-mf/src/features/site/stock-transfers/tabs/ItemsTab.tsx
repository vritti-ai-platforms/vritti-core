import { useQueryClient } from '@tanstack/react-query';
import { SITE_STOCK_TRANSFERS } from '@vritti/commerce-permissions/stock-transfers';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  DataTable,
  DateCell,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog, useFormatters } from '@vritti/quantum-ui/hooks';
import { Typography } from '@vritti/quantum-ui/Typography';
import { Ban, Package, Pencil, Plus, Trash2 } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import {
  STOCK_TRANSFER_ITEMS_TABLE_KEY,
  useRemoveStockTransferItem,
  useStockTransferActions,
  useStockTransferItemsTable,
} from '@/hooks/site/stock-transfers';
import {
  StockTransferActionValues,
  type StockTransferDetail,
  type StockTransferItemRow,
  StockTransferStatusValues,
} from '@/schemas/stock-transfers';
import { CancelStockTransferItemDialog } from '../forms/CancelStockTransferItemDialog';
import { StockTransferItemDialog } from '../forms/StockTransferItemDialog';

interface ItemsTabProps {
  transfer: StockTransferDetail;
  receiving: boolean;
}

// The items asked for, in their own unit and in stock units with what was issued, is in transit, received, written off
// and cancelled; the receiving site adds, changes and removes them while the transfer is a draft and cancels what is
// left of one once requested
export const ItemsTab: React.FC<ItemsTabProps> = ({ transfer, receiving }) => {
  const queryClient = useQueryClient();
  const fmt = useFormatters();
  const addDialog = useDialog();
  const { data: actions } = useStockTransferActions(transfer.id);
  const itemsTableQuery = useStockTransferItemsTable(transfer.id);
  const removeMutation = useRemoveStockTransferItem();
  const canEdit = actions.availableActions.includes(StockTransferActionValues.EDIT);
  const editTip = actions.blockers.edit ?? 'Items change only while the transfer is a draft.';
  const requested = transfer.status === StockTransferStatusValues.REQUESTED;

  const columns = useMemo<ColumnDef<StockTransferItemRow>[]>(() => {
    // A stock quantity with the item's stock unit
    const stockQty = (row: StockTransferItemRow, qty: number) => (
      <span className="font-mono tabular-nums">{`${fmt.number(qty).primary} ${row.stockUomSymbol}`}</span>
    );
    return [
      {
        accessorKey: 'inventoryItemName',
        header: 'Item',
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span>{row.original.inventoryItemName}</span>
            <StringCell value={row.original.sku} mono className="text-xs text-muted-foreground" />
          </div>
        ),
        meta: { grow: true },
        enableSorting: true,
      },
      {
        accessorKey: 'unitQty',
        header: 'Asked For',
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-mono tabular-nums">{`${fmt.number(row.original.unitQty).primary} ${row.original.uomSymbol}`}</span>
            {row.original.uomSymbol !== row.original.stockUomSymbol && (
              <Typography variant="caption" intent="muted">
                {`${fmt.number(row.original.stockQty).primary} ${row.original.stockUomSymbol}`}
              </Typography>
            )}
          </div>
        ),
      },
      { id: 'issuedQty', header: 'Issued', cell: ({ row }) => stockQty(row.original, row.original.issuedQty) },
      {
        id: 'inTransitQty',
        header: 'In Transit',
        cell: ({ row }) => stockQty(row.original, row.original.inTransitQty),
      },
      { id: 'receivedQty', header: 'Received', cell: ({ row }) => stockQty(row.original, row.original.receivedQty) },
      {
        id: 'writtenOffQty',
        header: 'Written Off',
        cell: ({ row }) => stockQty(row.original, row.original.writtenOffQty),
      },
      { id: 'cancelledQty', header: 'Cancelled', cell: ({ row }) => stockQty(row.original, row.original.cancelledQty) },
      { id: 'remainingQty', header: 'To Issue', cell: ({ row }) => stockQty(row.original, row.original.remainingQty) },
      {
        accessorKey: 'neededBy',
        header: 'Needed By',
        cell: ({ row }) => <DateCell value={row.original.neededBy} />,
        enableSorting: true,
      },
      {
        accessorKey: 'cancelReason',
        header: 'Cancel Reason',
        cell: ({ row }) => <StringCell value={row.original.cancelReason} />,
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <RowActions
            actions={[
              {
                id: 'edit',
                icon: Pencil,
                label: 'Edit',
                permission: SITE_STOCK_TRANSFERS.edit,
                hidden: !receiving,
                disabled: !canEdit,
                disabledTip: editTip,
                dialog: {
                  title: 'Edit Item',
                  description: `Change ${row.original.inventoryItemName} on this draft.`,
                  content: (close) => (
                    <StockTransferItemDialog
                      transferId={transfer.id}
                      item={row.original}
                      onSuccess={close}
                      onCancel={close}
                    />
                  ),
                },
              },
              {
                id: 'cancel-remainder',
                icon: Ban,
                label: 'Cancel Remainder',
                permission: SITE_STOCK_TRANSFERS.edit,
                hidden: !receiving,
                disabled: !requested || row.original.remainingQty <= 0,
                disabledTip: requested
                  ? 'Nothing is left to issue for this item.'
                  : 'What is left can be cancelled once the transfer is requested.',
                dialog: {
                  title: 'Cancel Remainder',
                  description: `The ${fmt.number(row.original.remainingQty).primary} ${row.original.stockUomSymbol} of ${row.original.inventoryItemName} not yet issued will not be issued.`,
                  content: (close) => (
                    <CancelStockTransferItemDialog
                      transferId={transfer.id}
                      itemId={row.original.id}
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
                permission: SITE_STOCK_TRANSFERS.edit,
                hidden: !receiving,
                disabled: !canEdit,
                disabledTip: editTip,
                confirm: {
                  title: `Remove ${row.original.inventoryItemName}?`,
                  description: 'The item comes off this draft transfer.',
                  confirmLabel: 'Remove',
                  variant: 'destructive',
                },
                onClick: () => removeMutation.mutateAsync({ id: transfer.id, itemId: row.original.id }),
              },
            ]}
          />
        ),
        enableSorting: false,
        enableHiding: false,
      },
    ];
  }, [fmt, receiving, canEdit, editTip, requested, transfer.id, removeMutation.mutateAsync]);

  const itemsTable = useDataTable({
    columns,
    query: itemsTableQuery,
    slug: 'commerce-site-stock-transfer-items',
    label: 'item',
    enableRowSelection: false,
    enableSorting: true,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: STOCK_TRANSFER_ITEMS_TABLE_KEY(transfer.id) }),
  });

  const addItemAction = receiving ? (
    <Button
      shortcut="n"
      size="sm"
      permission={SITE_STOCK_TRANSFERS.edit}
      startAdornment={<Plus className="size-4" />}
      onClick={addDialog.open}
      disabled={!canEdit}
      disabledTip={editTip}
    >
      Add Item
    </Button>
  ) : undefined;

  return (
    <>
      <DataTable
        table={itemsTable}
        mode="tab"
        permission={SITE_STOCK_TRANSFERS.view}
        toolbarActions={addItemAction ? { actions: addItemAction } : undefined}
        emptyStateConfig={{
          icon: Package,
          title: 'No items',
          description: receiving
            ? 'Add the items this site needs, then request the transfer.'
            : 'The receiving site has not added any items yet.',
          action: addItemAction,
        }}
      />
      <Dialog
        handle={addDialog}
        icon={Package}
        title="Add Item"
        description="An item this site carries, in one of its units."
        content={(close) => <StockTransferItemDialog transferId={transfer.id} onSuccess={close} onCancel={close} />}
      />
    </>
  );
};
