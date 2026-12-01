import type React from 'react';
import { SetPurchasingGroupForm } from '@/components/purchasing-groups/SetPurchasingGroupForm';
import type { UseSetItemSitePurchasingGroup } from '../types';

interface SetItemSitePurchasingGroupFormProps {
  useSet: UseSetItemSitePurchasingGroup;
  inventoryItemId: string;
  siteId: string;
  onSuccess: () => void;
  onCancel: () => void;
}

// Sets or clears the purchasing group responsible for an item at one of the purchasing organization's sites
export const SetItemSitePurchasingGroupForm: React.FC<SetItemSitePurchasingGroupFormProps> = ({
  useSet,
  inventoryItemId,
  siteId,
  onSuccess,
  onCancel,
}) => {
  const setMutation = useSet({ onSuccess });
  return (
    <SetPurchasingGroupForm
      purchasingGroupId={null}
      mutation={setMutation}
      toVariables={(data) => ({ inventoryItemId, siteId, data })}
      onCancel={onCancel}
    />
  );
};
