import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { Select } from '@vritti/quantum-ui/Select';
import { Switch } from '@vritti/quantum-ui/Switch';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useCreateSupplierLegalEntity } from '@/hooks/legal-entity/suppliers';
import {
  type CreateSupplierLegalEntityFormData,
  createSupplierLegalEntitySchema,
  SUPPLIER_PAYMENT_METHOD_OPTIONS,
} from '@/schemas/supplier-legal-entities';
import { PaymentTermSelector } from '@/selectors/payment-term';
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
        partyBankAccountId: null,
        paymentBlocked: data.paymentBlocked,
        postingBlocked: data.postingBlocked,
        isActive: data.isActive,
      })}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <SupplierSelector name="supplierId" label="Supplier" />
        </div>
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
        <Switch name="paymentBlocked" label="Payment Blocked" description="Holds payments to this supplier here" />
        <Switch
          name="postingBlocked"
          label="Posting Blocked"
          description="Stops posting this supplier's invoices and payments here"
        />
        <Switch name="isActive" label="Active" description="An inactive supplier takes no new invoices here" />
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
