import type React from 'react';
import { PurchasingDataForm } from '@/components/purchasing-data/PurchasingDataForm';
import { useSetPurchasingData } from '@/hooks/site/inventory-items';
import type { SupplierItemPurchasingDataRow } from '@/schemas/suppliers';

interface SitePurchasingDataDialogProps {
  inventoryItemId: string;
  purchasingOrganizationId: string;
  entry: SupplierItemPurchasingDataRow;
  onSuccess: () => void;
  onCancel: () => void;
}

// The site's own lead time and order quantities for a supplier item in the purchasing org the table shows
export const SitePurchasingDataDialog: React.FC<SitePurchasingDataDialogProps> = ({
  inventoryItemId,
  purchasingOrganizationId,
  entry,
  onSuccess,
  onCancel,
}) => {
  const setMutation = useSetPurchasingData(inventoryItemId, entry.supplierItemId, { onSuccess });
  return (
    <PurchasingDataForm
      entry={entry}
      mutation={setMutation}
      toPayload={(values) => ({ purchasingOrganizationId, ...values })}
      onCancel={onCancel}
    />
  );
};
