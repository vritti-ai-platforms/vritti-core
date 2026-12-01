import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useSupplierLegalEntityFields } from '@/components/suppliers/useSupplierLegalEntityFields';
import { useCreateSupplierLegalEntity } from '@/hooks/organization/suppliers';
import {
  type CreateOrgSupplierLegalEntityFormData,
  createOrgSupplierLegalEntitySchema,
  LegalEntityPickerModeValues,
} from '@/schemas/supplier-legal-entities';
import { LegalEntitySelector } from '@/selectors/legal-entity';

interface AddToLegalEntityFormProps {
  supplierId: string;
  partyId: string;
  onSuccess: () => void;
  onCancel: () => void;
}

// Extends the organization's supplier to one of its legal entities with the invoice and payment data it posts with there
export const AddToLegalEntityForm: React.FC<AddToLegalEntityFormProps> = ({
  supplierId,
  partyId,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<CreateOrgSupplierLegalEntityFormData>({
    resolver: zodResolver(createOrgSupplierLegalEntitySchema),
    defaultValues: { paymentBlocked: false, postingBlocked: false, isActive: true },
  });
  const createMutation = useCreateSupplierLegalEntity({ onSuccess });
  const legalEntityFields = useSupplierLegalEntityFields(partyId);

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
          defaultPaymentMethod: data.defaultPaymentMethod ?? null,
          partyBankAccountId: data.partyBankAccountId ?? null,
          paymentBlocked: data.paymentBlocked,
          postingBlocked: data.postingBlocked,
          isActive: data.isActive,
        },
      })}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <LegalEntitySelector
            name="legalEntityId"
            mode={LegalEntityPickerModeValues.NOT_EXTENDED_FOR_SUPPLIER}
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
          Add to Legal Entity
        </Button>
      </DialogActions>
    </Form>
  );
};
