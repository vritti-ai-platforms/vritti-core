import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useSupplierLeEnrollmentFields } from '@/components/suppliers/useSupplierLeEnrollmentFields';
import { useCreateSupplierLeEnrollment } from '@/hooks/legal-entity/suppliers';
import {
  type CreateSupplierLeEnrollmentFormData,
  createSupplierLeEnrollmentSchema,
} from '@/schemas/supplier-le-enrollments';
import { SupplierSelector } from '@/selectors/supplier';

interface EnrollSupplierDialogProps {
  onSuccess: () => void;
  onCancel: () => void;
}

export const EnrollSupplierDialog: React.FC<EnrollSupplierDialogProps> = ({ onSuccess, onCancel }) => {
  const form = useForm<CreateSupplierLeEnrollmentFormData>({
    resolver: zodResolver(createSupplierLeEnrollmentSchema),
    defaultValues: { paymentBlocked: false, postingBlocked: false, isActive: true, transferMarkupPercent: 0 },
  });
  const createMutation = useCreateSupplierLeEnrollment({ onSuccess });
  const [partyId, setPartyId] = useState<string>();
  const [internal, setInternal] = useState(false);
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
        supplierId: data.supplierId,
        defaultPaymentTermId: data.defaultPaymentTermId,
        preferredPaymentMethod: data.preferredPaymentMethod ?? null,
        preferredBankAccountId: data.preferredBankAccountId ?? null,
        paymentBlocked: data.paymentBlocked,
        postingBlocked: data.postingBlocked,
        isActive: data.isActive,
        ...(internal ? { transferMarkupPercent: data.transferMarkupPercent } : {}),
      })}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <SupplierSelector
            name="supplierId"
            label="Supplier"
            onOptionSelect={(option) => {
              setPartyId(option.additionals.partyId);
              setInternal(option.additionals.supplyingSite !== null);
              form.resetField('preferredBankAccountId');
            }}
          />
        </div>
        {legalEntityFields}
      </div>
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loadingText="Enrolling...">
          Enroll Supplier
        </Button>
      </DialogActions>
    </Form>
  );
};
