import { Button } from '@vritti/quantum-ui/Button';
import { DatePicker } from '@vritti/quantum-ui/DatePicker';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { useWorkspaceCurrency } from '@vritti/quantum-ui/hooks';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import {
  buildEditSupplierBillingSchema,
  type EditSupplierBillingFormData,
  type SupplierBilling,
  SupplierBillingSourceValues,
  SupplierBillingStatusValues,
} from '@/schemas/supplier-billing';
import type { SupplierBillingBinding } from '../bindings';

interface EditSupplierBillingDialogProps {
  binding: SupplierBillingBinding;
  invoice: SupplierBilling;
  onSuccess: () => void;
  onCancel: () => void;
}

// Edits an invoice's number, dates, notes and foreign-currency rate; its tax date only while it is a draft
export const EditSupplierBillingDialog: React.FC<EditSupplierBillingDialogProps> = ({
  binding,
  invoice,
  onSuccess,
  onCancel,
}) => {
  const workspaceCurrency = useWorkspaceCurrency();
  const foreignCurrency = invoice.currencyCode !== workspaceCurrency;
  const isDraft = invoice.status === SupplierBillingStatusValues.DRAFT;
  const isSelfInvoice = invoice.source === SupplierBillingSourceValues.SELF_INVOICED;
  const isTaxDateFollowing = isDraft && invoice.taxDate === invoice.documentDate;
  const form = useForm<EditSupplierBillingFormData>({
    resolver: zodResolver(buildEditSupplierBillingSchema({ foreignCurrency })),
    defaultValues: {
      documentNumber: invoice.documentNumber,
      documentDate: invoice.documentDate,
      taxDate: invoice.taxDate,
      exchangeRate: invoice.exchangeRate,
      notes: invoice.notes ?? '',
    },
  });
  const updateMutation = binding.useUpdateInvoice({ onSuccess });
  const documentDate = useWatch({ control: form.control, name: 'documentDate' });

  // A draft's tax date that matches its invoice date keeps following it until it is picked
  useEffect(() => {
    if (isTaxDateFollowing && documentDate && !form.getFieldState('taxDate').isDirty) {
      form.setValue('taxDate', documentDate);
    }
  }, [isTaxDateFollowing, documentDate, form]);

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={({ exchangeRate, taxDate, ...data }) => ({
        invoice,
        data: {
          ...data,
          notes: data.notes || null,
          ...(isDraft ? { taxDate } : {}),
          ...(foreignCurrency ? { exchangeRate } : {}),
        },
      })}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField
          name="documentNumber"
          label="Invoice Number"
          placeholder="As printed by the supplier"
          disabled={isSelfInvoice}
          description={isSelfInvoice ? 'Numbered from our self-invoice series' : undefined}
        />
        <DatePicker name="documentDate" label="Invoice Date" />
        <DatePicker
          name="taxDate"
          label="Tax Date"
          disabled={!isDraft}
          description={isDraft ? 'Changes only while the invoice is a draft' : 'Locked once the invoice is posted'}
        />
      </div>
      {foreignCurrency && (
        <TextField
          name="exchangeRate"
          label={`Exchange Rate (${invoice.currencyCode} → ${workspaceCurrency})`}
          type="number"
          positive
          nonZero
          description="A rate other than an order's puts a hold on the lines on it"
        />
      )}
      <TextArea name="notes" label="Notes (optional)" placeholder="e.g. Received with the second delivery" />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save Changes
        </Button>
      </DialogActions>
    </Form>
  );
};
