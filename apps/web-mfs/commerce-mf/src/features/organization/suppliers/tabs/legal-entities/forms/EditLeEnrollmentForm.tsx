import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { transferMarkupField } from '@/components/suppliers/transferMarkupField';
import { usePreferredPaymentFields } from '@/components/suppliers/usePreferredPaymentFields';
import { useUpdateSupplierLeEnrollment } from '@/hooks/organization/suppliers';
import {
  type OrgSupplierLeEnrollment,
  type UpdateSupplierLeEnrollmentFormData,
  updateSupplierLeEnrollmentSchema,
} from '@/schemas/supplier-le-enrollments';
import { PaymentTermSelector } from '@/selectors/payment-term';

interface EditLeEnrollmentFormProps {
  enrollment: OrgSupplierLeEnrollment;
  onSuccess: () => void;
  onCancel: () => void;
}

// Edits a supplier's default payment term and preferred payment in one of the organization's legal entities
export const EditLeEnrollmentForm: React.FC<EditLeEnrollmentFormProps> = ({ enrollment, onSuccess, onCancel }) => {
  const form = useForm<UpdateSupplierLeEnrollmentFormData>({
    resolver: zodResolver(updateSupplierLeEnrollmentSchema),
    defaultValues: {
      defaultPaymentTermId: enrollment.defaultPaymentTermId,
      preferredPaymentMethod: enrollment.preferredPaymentMethod ?? undefined,
      preferredBankAccountId: enrollment.preferredBankAccountId ?? undefined,
      transferMarkupPercent: enrollment.transferMarkupPercent,
    },
  });
  const preferredPaymentFields = usePreferredPaymentFields(enrollment.partyId, () =>
    form.resetField('preferredPaymentMethod', { defaultValue: undefined }),
  );
  const internal = enrollment.supplyingSite !== null;
  const updateMutation = useUpdateSupplierLeEnrollment({ onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        supplierId: enrollment.supplierId,
        legalEntityId: enrollment.legalEntityId,
        data: {
          defaultPaymentTermId: data.defaultPaymentTermId,
          preferredPaymentMethod: data.preferredPaymentMethod ?? null,
          preferredBankAccountId: data.preferredBankAccountId ?? null,
          ...(internal ? { transferMarkupPercent: data.transferMarkupPercent } : {}),
        },
      })}
    >
      <div className="grid grid-cols-1 gap-4">
        <PaymentTermSelector
          name="defaultPaymentTermId"
          label="Default Payment Term"
          description="For invoices without a purchase order; an order's invoice takes the order's term"
        />
        {transferMarkupField(internal)}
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
