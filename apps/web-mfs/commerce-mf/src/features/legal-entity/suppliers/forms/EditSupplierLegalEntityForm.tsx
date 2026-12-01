import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { Select } from '@vritti/quantum-ui/Select';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useUpdateSupplierLegalEntity } from '@/hooks/legal-entity/suppliers';
import {
  SUPPLIER_PAYMENT_METHOD_OPTIONS,
  type SupplierLegalEntity,
  type UpdateSupplierLegalEntityFormData,
  updateSupplierLegalEntitySchema,
} from '@/schemas/supplier-legal-entities';
import { PartyBankAccountSelector } from '@/selectors/party-bank-account';
import { PaymentTermSelector } from '@/selectors/payment-term';

interface EditSupplierLegalEntityFormProps {
  supplier: SupplierLegalEntity;
  onSuccess: () => void;
  onCancel: () => void;
}

export const EditSupplierLegalEntityForm: React.FC<EditSupplierLegalEntityFormProps> = ({
  supplier,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<UpdateSupplierLegalEntityFormData>({
    resolver: zodResolver(updateSupplierLegalEntitySchema),
    defaultValues: {
      defaultPaymentTermId: supplier.defaultPaymentTermId,
      defaultPaymentMethod: supplier.defaultPaymentMethod ?? undefined,
      partyBankAccountId: supplier.partyBankAccountId ?? undefined,
    },
  });
  const updateMutation = useUpdateSupplierLegalEntity({ onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        supplierId: supplier.supplierId,
        data: {
          defaultPaymentTermId: data.defaultPaymentTermId,
          defaultPaymentMethod: data.defaultPaymentMethod ?? null,
          partyBankAccountId: data.partyBankAccountId ?? null,
        },
      })}
    >
      <div className="grid grid-cols-1 gap-4">
        <PaymentTermSelector
          name="defaultPaymentTermId"
          label="Default Payment Term"
          description="For invoices without a purchase order; an order's invoice takes the order's term"
        />
        <Select
          name="defaultPaymentMethod"
          label="Payment Method"
          placeholder="Select a method"
          options={SUPPLIER_PAYMENT_METHOD_OPTIONS}
          clearable
        />
        <PartyBankAccountSelector
          name="partyBankAccountId"
          label="Pay To"
          partyId={supplier.partyId}
          clearable
          description="The supplier's bank account this legal entity pays into"
        />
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
