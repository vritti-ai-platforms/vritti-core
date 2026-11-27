import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import {
  type SendSupplierBillingEmailFormData,
  type SupplierBilling,
  sendSupplierBillingEmailSchema,
} from '@/schemas/supplier-billing';
import type { SupplierBillingBinding } from '../bindings';

interface SendSupplierBillingEmailDialogProps {
  binding: SupplierBillingBinding;
  invoice: SupplierBilling;
  onSuccess: () => void;
  onCancel: () => void;
}

// Emails the self-invoice with its PDF, to the supplier's address unless another is given
export const SendSupplierBillingEmailDialog: React.FC<SendSupplierBillingEmailDialogProps> = ({
  binding,
  invoice,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<SendSupplierBillingEmailFormData>({
    resolver: zodResolver(sendSupplierBillingEmailSchema),
    defaultValues: { email: '' },
  });
  const sendMutation = binding.useSendEmail({ onSuccess });

  return (
    <Form
      form={form}
      mutation={sendMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({ invoice, email: data.email })}
    >
      <TextField
        name="email"
        label="Recipient Email (Optional)"
        type="email"
        placeholder="Uses the supplier's email if left empty"
      />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Sending...">
          Send to Supplier
        </Button>
      </DialogActions>
    </Form>
  );
};
