import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useSupplierLegalEntityFields } from '@/components/suppliers/useSupplierLegalEntityFields';
import { useCreateSupplierLegalEntity } from '@/hooks/legal-entity/suppliers';
import {
  type CreateSupplierLegalEntityFormData,
  createSupplierLegalEntitySchema,
} from '@/schemas/supplier-legal-entities';
import { SupplierSelector } from '@/selectors/supplier';

interface ExtendSupplierDialogProps {
  onSuccess: () => void;
  onCancel: () => void;
}

export const ExtendSupplierDialog: React.FC<ExtendSupplierDialogProps> = ({ onSuccess, onCancel }) => {
  const form = useForm<CreateSupplierLegalEntityFormData>({
    resolver: zodResolver(createSupplierLegalEntitySchema),
    defaultValues: { paymentBlocked: false, postingBlocked: false, isActive: true },
  });
  const createMutation = useCreateSupplierLegalEntity({ onSuccess });
  const [partyId, setPartyId] = useState<string>();
  const legalEntityFields = useSupplierLegalEntityFields(partyId);

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        supplierId: data.supplierId,
        defaultPaymentTermId: data.defaultPaymentTermId,
        defaultPaymentMethod: data.defaultPaymentMethod ?? null,
        partyBankAccountId: data.partyBankAccountId ?? null,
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
            onOptionSelect={(option) => {
              setPartyId(option.additionals.partyId);
              form.resetField('partyBankAccountId');
            }}
          />
        </div>
        {legalEntityFields}
      </div>
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loadingText="Extending...">
          Extend Supplier
        </Button>
      </DialogActions>
    </Form>
  );
};
