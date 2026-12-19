import { Button } from '@vritti/quantum-ui/Button';
import { DateTimePicker } from '@vritti/quantum-ui/DateTimePicker';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useSetCustomerBillingEInvoice } from '@/hooks/legal-entity/customer-billing';
import {
  type CustomerBillingDetail,
  type SetEInvoiceData,
  type SetEInvoiceFormValues,
  setEInvoiceSchema,
} from '@/schemas/customer-billing';

interface EInvoiceDialogProps {
  invoice: CustomerBillingDetail;
  onSuccess: () => void;
  onCancel: () => void;
}

// Records the reference the tax authority's e-invoice system gave the document, or corrects it
export const EInvoiceDialog: React.FC<EInvoiceDialogProps> = ({ invoice, onSuccess, onCancel }) => {
  const form = useForm<SetEInvoiceFormValues, unknown, SetEInvoiceData>({
    resolver: zodResolver(setEInvoiceSchema),
    defaultValues:
      invoice.eInvoiceReference !== null && invoice.eInvoiceAckNumber !== null && invoice.eInvoiceAckDate !== null
        ? {
            reference: invoice.eInvoiceReference,
            ackNumber: invoice.eInvoiceAckNumber,
            ackDate: invoice.eInvoiceAckDate,
          }
        : { reference: '', ackNumber: '' },
  });
  const eInvoiceMutation = useSetCustomerBillingEInvoice({ onSuccess });

  return (
    <Form
      form={form}
      mutation={eInvoiceMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: invoice.id, ...data })}
    >
      <TextField name="reference" label="Reference" placeholder="e.g. 6a1f4c0e2b9d8f7a3c5e1b0d9f8e7a6c" />
      <TextField name="ackNumber" label="Acknowledgement Number" placeholder="e.g. 112410000123456" />
      <DateTimePicker name="ackDate" label="Acknowledged" />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save Reference
        </Button>
      </DialogActions>
    </Form>
  );
};
