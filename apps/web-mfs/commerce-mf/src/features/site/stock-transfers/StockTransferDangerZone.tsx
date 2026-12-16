import { SITE_STOCK_TRANSFERS } from '@vritti/commerce-permissions/stock-transfers';
import { DangerZone } from '@vritti/quantum-ui/DangerZone';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { Ban } from 'lucide-react';
import type React from 'react';
import { useNavigate } from 'react-router-dom';
import { CancelStockTransferDialog } from '@/components/stock-transfers/CancelStockTransferDialog';
import { useCancelStockTransfer, useDeleteStockTransfer, useStockTransferActions } from '@/hooks/site/stock-transfers';
import {
  StockTransferActionValues,
  type StockTransferDetail,
  StockTransferStatusValues,
} from '@/schemas/stock-transfers';

// The receiving site's destructive steps: deleting a draft outright, or cancelling a requested transfer with a reason —
// each disabled with the reason it can't run
export const StockTransferDangerZone: React.FC<{ transfer: StockTransferDetail }> = ({ transfer }) => {
  const navigate = useNavigate();
  const cancelDialog = useDialog();
  const { data: actions } = useStockTransferActions(transfer.id);
  const deleteMutation = useDeleteStockTransfer();
  const canCancel = actions.availableActions.includes(StockTransferActionValues.CANCEL);
  const canDelete = actions.availableActions.includes(StockTransferActionValues.DELETE);

  if (transfer.status === StockTransferStatusValues.DRAFT) {
    return (
      <DangerZone
        title="Delete this draft transfer"
        description="This action cannot be undone. The draft and its items are permanently removed."
        buttonText="Delete Draft"
        permission={SITE_STOCK_TRANSFERS.delete}
        confirm={{
          title: `Delete "${transfer.transferNumber}"?`,
          description: 'This draft transfer and its items will be permanently removed.',
          confirmLabel: 'Delete',
          variant: 'destructive',
        }}
        onClick={() => deleteMutation.mutateAsync(transfer.id, { onSuccess: () => navigate('..') })}
        isLoading={deleteMutation.isPending}
        disabled={!canDelete}
        warning={actions.blockers.delete ?? undefined}
        showWarning={!canDelete}
      />
    );
  }

  return (
    <>
      <DangerZone
        title="Cancel this transfer"
        description="Nothing more is issued against it; stock already in transit can still be received or written off."
        buttonText="Cancel Transfer"
        permission={SITE_STOCK_TRANSFERS.delete}
        onClick={cancelDialog.open}
        disabled={!canCancel}
        warning={actions.blockers.cancel ?? undefined}
        showWarning={!canCancel}
      />
      <Dialog
        handle={cancelDialog}
        icon={Ban}
        title={`Cancel "${transfer.transferNumber}"?`}
        description={`${transfer.supplyingSite.name} will no longer issue against it.`}
        content={(close) => (
          <CancelStockTransferDialog
            transfer={transfer}
            useCancel={useCancelStockTransfer}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
    </>
  );
};
