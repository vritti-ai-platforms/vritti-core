import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useSupplierLeEnrollmentFields } from '@/components/suppliers/useSupplierLeEnrollmentFields';
import { useCreateSupplierLeEnrollment } from '@/hooks/organization/suppliers';
import {
  type CreateOrgSupplierLeEnrollmentFormData,
  createOrgSupplierLeEnrollmentSchema,
  LegalEntityPickerModeValues,
} from '@/schemas/supplier-le-enrollments';
import { LegalEntitySelector } from '@/selectors/legal-entity';

interface EnrollInLegalEntityFormProps {
  supplierId: string;
  partyId: string;
  // Whether the supplier is one of our sites, which sells at a transfer markup
  internal: boolean;
  onSuccess: () => void;
  onCancel: () => void;
}

// Enrolls the organization's supplier to one of its legal entities with the invoice and payment data it posts with there
export const EnrollInLegalEntityForm: React.FC<EnrollInLegalEntityFormProps> = ({
  supplierId,
  partyId,
  internal,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<CreateOrgSupplierLeEnrollmentFormData>({
    resolver: zodResolver(createOrgSupplierLeEnrollmentSchema),
    defaultValues: { paymentBlocked: false, postingBlocked: false, isActive: true, transferMarkupPercent: 0 },
  });
  const createMutation = useCreateSupplierLeEnrollment({ onSuccess });
  const legalEntityFields = useSupplierLeEnrollmentFields(
    partyId,
    () => form.resetField('preferredPaymentMethod'),
    internal,
  );

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        supplierId,
        data: {
          legalEntityId: data.legalEntityId,
          defaultPaymentTermId: data.defaultPaymentTermId,
          preferredPaymentMethod: data.preferredPaymentMethod ?? null,
          preferredBankAccountId: data.preferredBankAccountId ?? null,
          paymentBlocked: data.paymentBlocked,
          postingBlocked: data.postingBlocked,
          isActive: data.isActive,
          ...(internal ? { transferMarkupPercent: data.transferMarkupPercent } : {}),
        },
      })}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <LegalEntitySelector
            name="legalEntityId"
            mode={LegalEntityPickerModeValues.NOT_ENROLLED_FOR_SUPPLIER}
            supplierId={supplierId}
          />
        </div>
        {legalEntityFields}
      </div>
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Enroll in Legal Entity
        </Button>
      </DialogActions>
    </Form>
  );
};
