import { useFeaturePaths } from '@vritti/platform-ui';
import { DangerZone } from '@vritti/quantum-ui/DangerZone';
import type React from 'react';
import { useNavigate } from 'react-router-dom';
import { PurchaseActionValues, type PurchaseDetail, type PurchaseItemView } from '@/schemas/purchases';
import { purchasePath } from '@/utils/featurePaths';
import { isProcessing, type PurchasesBinding } from '../bindings';
import { purchaseChangeTip } from '../purchaseState';

interface PurchaseItemDangerZoneProps {
  binding: PurchasesBinding;
  purchase: PurchaseDetail;
  item: PurchaseItemView;
}

// Removes the item from its purchase and returns to the purchase's items; blocked while the purchase is closed to item
// changes or part of the item is allocated
export const PurchaseItemDangerZone: React.FC<PurchaseItemDangerZoneProps> = ({ binding, purchase, item }) => {
  const navigate = useNavigate();
  const itemsPath = purchasePath(useFeaturePaths(), purchase, 'items');
  const removeMutation = binding.useRemoveItem();
  const { data: actions } = binding.usePurchaseActions(purchase.id);
  const blocker = removeBlocker(
    binding,
    actions.availableActions.includes(PurchaseActionValues.EDIT_ITEMS),
    purchase,
    item,
  );

  return (
    <DangerZone
      title="Remove Item"
      description={`Take ${item.inventoryItemName} off "${purchase.purchaseNumber}". The inventory item itself is not deleted. Possible until part of it is allocated.`}
      buttonText="Remove Item"
      confirm={{
        title: `Remove "${item.inventoryItemName}"?`,
        description: `${item.inventoryItemName} is removed from "${purchase.purchaseNumber}".`,
        confirmLabel: 'Remove',
        variant: 'destructive',
      }}
      onClick={() =>
        removeMutation.mutateAsync(
          { id: purchase.id, itemId: item.id },
          { onSuccess: () => itemsPath && navigate(itemsPath) },
        )
      }
      isLoading={removeMutation.isPending}
      disabled={blocker !== null}
      warning={blocker ?? undefined}
      showWarning={blocker !== null}
      permission={binding.itemPermissions.remove}
    />
  );
};

// Why the item can't be removed, or null when it can: the workspace that buys it removes its allocations first, a site
// can't once the purchasing organization starts buying it
function removeBlocker(
  binding: PurchasesBinding,
  canEditItems: boolean,
  purchase: PurchaseDetail,
  item: PurchaseItemView,
): string | null {
  if (!canEditItems) return purchaseChangeTip(binding, purchase);
  if (item.allocatedPrimaryQty > 0) {
    return isProcessing(binding)
      ? 'Part of it is allocated; remove its allocations first.'
      : 'The purchasing organization has started buying it; only it can change it now.';
  }
  return null;
}
