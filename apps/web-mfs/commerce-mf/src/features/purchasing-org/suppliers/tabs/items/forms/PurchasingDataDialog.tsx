import type React from 'react';
import { PurchasingDataForm } from '@/components/purchasing-data/PurchasingDataForm';
import { useSetSupplierItem } from '@/hooks/purchasing-org/suppliers';
import type { SupplierItemPurchasingDataRow } from '@/schemas/suppliers';

interface PurchasingDataDialogProps {
  supplierId: string;
  entry: SupplierItemPurchasingDataRow;
  // Edits the purchasing org's values for every site instead of the row's site
  everySite?: boolean;
  onSuccess: () => void;
  onCancel: () => void;
}

// The lead time and order quantities the purchasing organization buys a supplier item on at the row's site, or at every
// site
export const PurchasingDataDialog: React.FC<PurchasingDataDialogProps> = ({
  supplierId,
  entry,
  everySite = false,
  onSuccess,
  onCancel,
}) => {
  const setMutation = useSetSupplierItem(supplierId, entry.supplierItemId, { onSuccess });
  return (
    <PurchasingDataForm
      entry={entry}
      everySite={everySite}
      mutation={setMutation}
      toPayload={(values) => ({ siteId: everySite ? null : entry.siteId, ...values })}
      onCancel={onCancel}
    />
  );
};
