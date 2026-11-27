import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import Decimal from '@vritti/quantum-ui/decimal';
import { Form } from '@vritti/quantum-ui/Form';
import { useWorkspaceCurrency } from '@vritti/quantum-ui/hooks';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { usePurchaseTypes } from '@/hooks/organization/purchase-types';
import {
  type EnrollmentPurchasing,
  type EnrollmentPurchasingFormData,
  enrollmentPurchasingSchema,
  type SupplierEnrollmentKey,
  toPurchasingPayload,
} from '@/schemas/supplier-enrollments';
import type { SupplierEnrollmentPurchasingBinding } from '../../bindings';
import { purchasingSections } from '../../forms/purchasingSections';
import { usePurchaseTypeOptions } from '../../usePurchaseTypeOptions';

interface EditPurchasingDialogProps {
  binding: SupplierEnrollmentPurchasingBinding;
  enrollmentKey: SupplierEnrollmentKey;
  purchasing: EnrollmentPurchasing;
  onSuccess: () => void;
  onCancel: () => void;
}

// Sets how purchasing from the supplier at the site runs — the documents it goes through, who approves its POs and
// above what, where goods land and whether they wait in quarantine, and the invoice tolerances; a PO copies them when
// it is made
export const EditPurchasingDialog: React.FC<EditPurchasingDialogProps> = ({
  binding,
  enrollmentKey,
  purchasing,
  onSuccess,
  onCancel,
}) => {
  const leCurrencyCode = useWorkspaceCurrency();
  const form = useForm<EnrollmentPurchasingFormData>({
    resolver: zodResolver(enrollmentPurchasingSchema),
    defaultValues: {
      purchaseType: purchasing.purchaseType,
      approvalEnabled: purchasing.approvalEnabled,
      approverUserIds: purchasing.approverUserIds,
      approvalThreshold: new Decimal(purchasing.approvalThreshold.value).isZero()
        ? undefined
        : purchasing.approvalThreshold,
      qualityCheckEnabled: purchasing.qualityCheckEnabled,
      quarantineLocationId: purchasing.quarantineLocationId ?? undefined,
      priceTolerancePct: purchasing.priceTolerancePct,
      qtyTolerancePct: purchasing.qtyTolerancePct,
      amountTolerance: purchasing.amountTolerance,
    },
  });
  const updateMutation = binding.useUpdatePurchasing({ onSuccess });
  const { typeOf } = usePurchaseTypes();
  const typeOptions = usePurchaseTypeOptions(purchasing.purchaseType);
  const [purchaseType, approvalEnabled, qualityCheckEnabled] = useWatch({
    control: form.control,
    name: ['purchaseType', 'approvalEnabled', 'qualityCheckEnabled'],
  });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ ...enrollmentKey, data: toPurchasingPayload(data, leCurrencyCode) })}
    >
      <div className="flex flex-col gap-6">
        {purchasingSections({
          typeOptions,
          type: typeOf(purchaseType),
          siteId: enrollmentKey.siteId,
          approvalEnabled,
          qualityCheckEnabled,
          leCurrencyCode,
        })}
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save Purchasing
        </Button>
      </DialogActions>
    </Form>
  );
};
