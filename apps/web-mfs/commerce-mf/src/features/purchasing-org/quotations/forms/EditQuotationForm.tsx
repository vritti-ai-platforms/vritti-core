import { Button } from '@vritti/quantum-ui/Button';
import { DatePicker } from '@vritti/quantum-ui/DatePicker';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { parseISO } from '@vritti/quantum-ui/date-fns';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { CurrencySelector } from '@vritti/quantum-ui/selects/currency';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useUpdateQuotation } from '@/hooks/purchasing-org/quotations';
import {
  type QuotationDetail,
  QuotationStatusValues,
  type UpdateQuotationFormData,
  updateQuotationSchema,
} from '@/schemas/quotations';

interface EditQuotationFormProps {
  quotation: QuotationDetail;
  onSuccess: () => void;
  onCancel: () => void;
}

// Edits a quotation's header; its validity is fixed once posted, its currency once it has lines
export const EditQuotationForm: React.FC<EditQuotationFormProps> = ({ quotation, onSuccess, onCancel }) => {
  const posted = quotation.status === QuotationStatusValues.POSTED;
  const currencyLocked = posted || quotation.items.length > 0;
  const form = useForm<UpdateQuotationFormData>({
    resolver: zodResolver(updateQuotationSchema),
    defaultValues: {
      quotationNumber: quotation.quotationNumber,
      quotationDate: quotation.quotationDate,
      currencyCode: quotation.currencyCode,
      validFrom: quotation.validFrom,
      validTo: quotation.validTo,
      note: quotation.note ?? '',
    },
  });
  const validFrom = useWatch({ control: form.control, name: 'validFrom' });
  const updateMutation = useUpdateQuotation(quotation.id, { onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        quotationNumber: data.quotationNumber,
        quotationDate: data.quotationDate,
        note: data.note || null,
        ...(posted ? {} : { validFrom: data.validFrom, validTo: data.validTo || null }),
        ...(currencyLocked ? {} : { currencyCode: data.currencyCode }),
      })}
    >
      <FormSection title="Quotation">
        <TextField name="quotationNumber" label="Quotation Number" placeholder="e.g. SBD-Q-0411" />
        <DatePicker name="quotationDate" label="Quotation Date" />
        <CurrencySelector
          name="currencyCode"
          includeCodes={quotation.orderCurrencyCodes}
          disabled={currencyLocked || quotation.orderCurrencyCodes.length < 2}
          disabledTip={
            currencyLocked
              ? 'Remove all lines to change the currency'
              : `You buy from this supplier only in ${quotation.currencyCode}`
          }
        />
      </FormSection>

      <FormSection title="Validity">
        <DatePicker
          name="validFrom"
          label="Valid From"
          disabled={posted}
          description={posted ? 'Remove the posting to change this' : undefined}
        />
        <DatePicker
          name="validTo"
          label="Valid To (optional)"
          minDate={validFrom ? parseISO(validFrom) : undefined}
          disabled={posted}
          placeholder="No end date"
          description={posted ? 'Remove the posting to change this' : undefined}
        />
      </FormSection>

      <FormSection title="Note" contentClassName="block">
        <TextArea name="note" label="Note (optional)" placeholder="e.g. Negotiated terms, contact" />
      </FormSection>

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
