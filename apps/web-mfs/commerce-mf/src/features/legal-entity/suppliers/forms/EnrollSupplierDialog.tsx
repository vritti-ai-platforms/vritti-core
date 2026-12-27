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
  buildCreateSupplierLeEnrollmentSchema,
  type CreateSupplierLeEnrollmentFormData,
} from '@/schemas/supplier-le-enrollments';
import { SupplierPickerModeValues } from '@/schemas/suppliers';
import { SupplierSelector } from '@/selectors/supplier';

interface EnrollSupplierDialogProps {
  onSuccess: () => void;
  onCancel: () => void;
}

export const EnrollSupplierDialog: React.FC<EnrollSupplierDialogProps> = ({ onSuccess, onCancel }) => {
  const [fromOwnSite, setFromOwnSite] = useState(false);
  const form = useForm<CreateSupplierLeEnrollmentFormData>({
    resolver: zodResolver(buildCreateSupplierLeEnrollmentSchema(fromOwnSite)),
    defaultValues: { paymentBlocked: false, postingBlocked: false, isActive: true },
  });
  const createMutation = useCreateSupplierLeEnrollment({ onSuccess });
  const [partyId, setPartyId] = useState<string>();
  const legalEntityFields = useSupplierLeEnrollmentFields(partyId, fromOwnSite, () =>
    form.resetField('preferredPaymentMethod'),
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
      })}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <SupplierSelector
            name="supplierId"
            label="Supplier"
            mode={SupplierPickerModeValues.ENROLLABLE}
            onOptionSelect={(option) => {
              setPartyId(option.additionals.partyId);
              const isOwnSite = option.additionals.supplyingSite !== null;
              setFromOwnSite(isOwnSite);
              if (isOwnSite) form.resetField('defaultPaymentTermId');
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
