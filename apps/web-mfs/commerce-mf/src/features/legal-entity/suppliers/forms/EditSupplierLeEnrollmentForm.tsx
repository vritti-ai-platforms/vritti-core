import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { usePreferredPaymentFields } from '@/components/suppliers/usePreferredPaymentFields';
import { useUpdateSupplierLeEnrollment } from '@/hooks/legal-entity/suppliers';
import {
  buildUpdateSupplierLeEnrollmentSchema,
  OWN_SITE_PAYMENT_TERM_TIP,
  type SupplierLeEnrollment,
  type UpdateSupplierLeEnrollmentFormData,
} from '@/schemas/supplier-le-enrollments';
import { PaymentTermSelector } from '@/selectors/payment-term';

interface EditSupplierLeEnrollmentFormProps {
  supplier: SupplierLeEnrollment;
  onSuccess: () => void;
  onCancel: () => void;
}

export const EditSupplierLeEnrollmentForm: React.FC<EditSupplierLeEnrollmentFormProps> = ({
  supplier,
  onSuccess,
  onCancel,
}) => {
  const fromOwnSite = supplier.supplyingSiteId !== null;
  const form = useForm<UpdateSupplierLeEnrollmentFormData>({
    resolver: zodResolver(buildUpdateSupplierLeEnrollmentSchema(fromOwnSite)),
    defaultValues: {
      defaultPaymentTermId: supplier.defaultPaymentTermId ?? undefined,
      preferredPaymentMethod: supplier.preferredPaymentMethod ?? undefined,
      preferredBankAccountId: supplier.preferredBankAccountId ?? undefined,
    },
  });
  const preferredPaymentFields = usePreferredPaymentFields(supplier.partyId, () =>
    form.resetField('preferredPaymentMethod', { defaultValue: undefined }),
  );
  const updateMutation = useUpdateSupplierLeEnrollment({ onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        supplierId: supplier.supplierId,
        data: {
          defaultPaymentTermId: data.defaultPaymentTermId,
          preferredPaymentMethod: data.preferredPaymentMethod ?? null,
          preferredBankAccountId: data.preferredBankAccountId ?? null,
        },
      })}
    >
      <div className="grid grid-cols-1 gap-4">
        <PaymentTermSelector
          name="defaultPaymentTermId"
          label="Default Payment Term"
          description="For invoices without a purchase order; an order's invoice takes the order's term"
          disabled={fromOwnSite}
          disabledTip={OWN_SITE_PAYMENT_TERM_TIP}
        />
        {preferredPaymentFields}
      </div>
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save Changes
        </Button>
      </DialogActions>
    </Form>
  );
};
