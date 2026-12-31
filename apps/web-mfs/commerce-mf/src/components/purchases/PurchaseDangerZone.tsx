import { DangerZone } from '@vritti/quantum-ui/DangerZone';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { Ban } from 'lucide-react';
import type React from 'react';
import { useNavigate } from 'react-router-dom';
import type { PurchaseDetail } from '@/schemas/purchases';
import { isProcessing, type ProcessingPurchasesBinding, type PurchasesBinding } from './bindings';
import { CancelPurchaseDialog } from './forms/CancelPurchaseDialog';

interface PurchaseDangerZoneProps {
  binding: PurchasesBinding;
  purchase: PurchaseDetail;
}

interface DeletePurchaseZoneProps {
  binding: ProcessingPurchasesBinding;
  purchase: PurchaseDetail;
}

// Deletes the purchase while none of its items is released, disabled with the reason it is blocked
const DeletePurchaseZone: React.FC<DeletePurchaseZoneProps> = ({ binding, purchase }) => {
  const navigate = useNavigate();
  const deleteMutation = binding.processing.useDelete();
  const { purchaseNumber } = purchase;
  const { data: actions } = binding.usePurchaseActions(purchase.id);
  const deleteBlocker = actions.blockers.delete;

  return (
    <DangerZone
      title="Delete Purchase"
      description="Permanently remove this purchase and its items. Possible until an item is released; after that it can only be cancelled or closed."
      buttonText="Delete Purchase"
      confirm={{
        title: `Delete "${purchaseNumber}"?`,
        description: `"${purchaseNumber}" and its items will be permanently removed.`,
        confirmLabel: 'Delete',
        variant: 'destructive',
      }}
      onClick={() => deleteMutation.mutateAsync(purchase.id, { onSuccess: () => navigate('..') })}
      isLoading={deleteMutation.isPending}
      disabled={deleteBlocker !== null}
      warning={deleteBlocker ?? undefined}
      showWarning={deleteBlocker !== null}
      permission={binding.processing.permissions.delete}
    />
  );
};

// The purchase's destructive actions: cancelling it — by the workspace that buys it while nothing is received, by the
// site that raised it while nothing is allocated — and deleting it while no item is released; each disabled with the
// reason it is blocked
export const PurchaseDangerZone: React.FC<PurchaseDangerZoneProps> = ({ binding, purchase }) => {
  const cancelDialog = useDialog();
  const { purchaseNumber } = purchase;
  const { data: actions } = binding.usePurchaseActions(purchase.id);
  const cancelBlocker = actions.blockers.cancel;

  return (
    <div className="flex flex-col gap-4">
      <DangerZone
        title="Cancel Purchase"
        description={
          isProcessing(binding)
            ? "Stop this purchase: its lines come off draft purchase orders and what is open on sent ones is cancelled, leaving other purchases' lines as they are. It stays on record, with the reason saved on it."
            : 'Stop this purchase before the purchasing organization starts buying it. It stays on record, with the reason saved on it.'
        }
        buttonText="Cancel Purchase"
        onClick={cancelDialog.open}
        disabled={cancelBlocker !== null}
        warning={cancelBlocker ?? undefined}
        showWarning={cancelBlocker !== null}
        permission={binding.permissions.cancel}
      />
      {isProcessing(binding) && <DeletePurchaseZone binding={binding} purchase={purchase} />}
      <Dialog
        handle={cancelDialog}
        icon={Ban}
        iconVariant="destructive"
        title={`Cancel "${purchaseNumber}"?`}
        description={
          isProcessing(binding)
            ? 'The purchase stops here and what it has open on purchase orders is cancelled. This cannot be undone.'
            : 'The purchase stops here and is not bought. This cannot be undone.'
        }
        content={(close) => (
          <CancelPurchaseDialog binding={binding} purchase={purchase} onSuccess={close} onCancel={close} />
        )}
      />
    </div>
  );
};
