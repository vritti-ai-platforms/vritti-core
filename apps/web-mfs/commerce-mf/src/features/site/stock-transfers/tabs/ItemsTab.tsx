import { SITE_STOCK_TRANSFERS } from '@vritti/commerce-permissions/stock-transfers';
import { Button } from '@vritti/quantum-ui/Button';
import type { RowAction } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog, useFormatters } from '@vritti/quantum-ui/hooks';
import { Ban, Package, Pencil, Plus, Trash2 } from 'lucide-react';
import type React from 'react';
import { useCallback } from 'react';
import { StockTransferItemsTable } from '@/components/stock-transfers/StockTransferItemsTable';
import { useRemoveStockTransferItem, useStockTransferActions } from '@/hooks/site/stock-transfers';
import {
  StockTransferActionValues,
  type StockTransferDetail,
  type StockTransferItemRow,
  StockTransferStatusValues,
} from '@/schemas/stock-transfers';
import { binding } from '../binding';
import { CancelStockTransferItemDialog } from '../forms/CancelStockTransferItemDialog';
import { StockTransferItemDialog } from '../forms/StockTransferItemDialog';

interface ItemsTabProps {
  transfer: StockTransferDetail;
  receiving: boolean;
}

// The transfer's items; the receiving site adds, changes and removes them while the transfer is a draft and cancels
// what is left of one once requested — an item that came from a purchase changes only there
export const ItemsTab: React.FC<ItemsTabProps> = ({ transfer, receiving }) => {
  const fmt = useFormatters();
  const addDialog = useDialog();
  const { data: actions } = useStockTransferActions(transfer.id);
  const removeMutation = useRemoveStockTransferItem();
  const canEdit = actions.availableActions.includes(StockTransferActionValues.EDIT);
  const editTip = actions.blockers.edit ?? 'Items change only while the transfer is a draft.';
  const requested = transfer.status === StockTransferStatusValues.REQUESTED;

  const rowActions = useCallback(
    (item: StockTransferItemRow): RowAction[] => {
      const fromPurchase = item.purchaseItemAllocationId !== null;
      const changeTip = fromPurchase ? 'A purchase put it here; change it on the purchase.' : editTip;
      return [
        {
          id: 'edit',
          icon: Pencil,
          label: 'Edit',
          permission: SITE_STOCK_TRANSFERS.edit,
          disabled: !canEdit || fromPurchase,
          disabledTip: changeTip,
          dialog: {
            title: 'Edit Item',
            description: `Change ${item.inventoryItemName} on this draft.`,
            content: (close) => (
              <StockTransferItemDialog transferId={transfer.id} item={item} onSuccess={close} onCancel={close} />
            ),
          },
        },
        {
          id: 'cancel-remainder',
          icon: Ban,
          label: 'Cancel Remainder',
          permission: SITE_STOCK_TRANSFERS.edit,
          disabled: !requested || item.remainingQty <= 0,
          disabledTip: requested
            ? 'Nothing is left to issue for this item.'
            : 'What is left can be cancelled once the transfer is requested.',
          dialog: {
            title: 'Cancel Remainder',
            description: `The ${fmt.number(item.remainingQty).primary} ${item.stockUomSymbol} of ${item.inventoryItemName} not yet issued will not be issued.`,
            content: (close) => (
              <CancelStockTransferItemDialog
                transferId={transfer.id}
                itemId={item.id}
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
          disabled: !canEdit || fromPurchase,
          disabledTip: changeTip,
          confirm: {
            title: `Remove ${item.inventoryItemName}?`,
            description: 'The item comes off this draft transfer.',
            confirmLabel: 'Remove',
            variant: 'destructive',
          },
          onClick: () => removeMutation.mutateAsync({ id: transfer.id, itemId: item.id }),
        },
      ];
    },
    [fmt, canEdit, editTip, requested, transfer.id, removeMutation.mutateAsync],
  );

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
      <StockTransferItemsTable
        binding={binding}
        transferId={transfer.id}
        rowActions={receiving ? rowActions : undefined}
        toolbarAction={addItemAction}
        emptyDescription={
          receiving
            ? 'Add the items this site needs, then request the transfer.'
            : 'The receiving site has not added any items yet.'
        }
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
