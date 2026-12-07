import type React from 'react';
import { SetPurchasingGroupForm } from '@/components/purchasing-groups/SetPurchasingGroupForm';
import { useBulkSetSiteItemsPurchasingGroup } from '@/hooks/site/inventory-items';

interface BulkSetPurchasingGroupFormProps {
  inventoryItemIds: string[];
  purchasingGroupId?: string;
  onSuccess: () => void;
  onCancel: () => void;
}

// Sets one purchasing group on the selected items the current site carries
export const BulkSetPurchasingGroupForm: React.FC<BulkSetPurchasingGroupFormProps> = ({
  inventoryItemIds,
  purchasingGroupId,
  onSuccess,
  onCancel,
}) => {
  const setGroupMutation = useBulkSetSiteItemsPurchasingGroup({ onSuccess });

  return (
    <SetPurchasingGroupForm
      purchasingGroupId={purchasingGroupId}
      mutation={setGroupMutation}
      toVariables={(data) => ({ inventoryItemIds, data })}
      onCancel={onCancel}
    />
  );
};
