import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { usePreferredPaymentFields } from '@/components/suppliers/usePreferredPaymentFields';
import { useUpdateSupplierLeEnrollment } from '@/hooks/organization/suppliers';
import {
  buildUpdateSupplierLeEnrollmentSchema,
  type OrgSupplierLeEnrollment,
  OWN_SITE_PAYMENT_TERM_TIP,
  type UpdateSupplierLeEnrollmentFormData,
} from '@/schemas/supplier-le-enrollments';
import { PaymentTermSelector } from '@/selectors/payment-term';

interface EditLeEnrollmentFormProps {
  enrollment: OrgSupplierLeEnrollment;
  onSuccess: () => void;
  onCancel: () => void;
}

// Edits a supplier's default payment term and preferred payment in one of the organization's legal entities
export const EditLeEnrollmentForm: React.FC<EditLeEnrollmentFormProps> = ({ enrollment, onSuccess, onCancel }) => {
  const fromOwnSite = enrollment.supplyingSiteId !== null;
  const form = useForm<UpdateSupplierLeEnrollmentFormData>({
    resolver: zodResolver(buildUpdateSupplierLeEnrollmentSchema(fromOwnSite)),
    defaultValues: {
      defaultPaymentTermId: enrollment.defaultPaymentTermId ?? undefined,
      preferredPaymentMethod: enrollment.preferredPaymentMethod ?? undefined,
      preferredBankAccountId: enrollment.preferredBankAccountId ?? undefined,
    },
  });
  const preferredPaymentFields = usePreferredPaymentFields(enrollment.partyId, () =>
    form.resetField('preferredPaymentMethod', { defaultValue: undefined }),
  );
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
