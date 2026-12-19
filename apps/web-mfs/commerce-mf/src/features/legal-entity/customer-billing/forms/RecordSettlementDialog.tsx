import { Button } from '@vritti/quantum-ui/Button';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import { DatePicker } from '@vritti/quantum-ui/DatePicker';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { parseISO } from '@vritti/quantum-ui/date-fns';
import { Form } from '@vritti/quantum-ui/Form';
import { Select } from '@vritti/quantum-ui/Select';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useCreateCustomerBillingSettlement } from '@/hooks/legal-entity/customer-billing';
import {
  type CustomerBillingDetail,
  type CustomerBillingPayment,
  type RecordSettlementData,
  type RecordSettlementFormValues,
  recordSettlementSchema,
  SettlementMethodValues,
  settlementMethodConfig,
} from '@/schemas/customer-billing';

const METHOD_OPTIONS = Object.entries(settlementMethodConfig).map(([value, { label }]) => ({ value, label }));

interface RecordSettlementDialogProps {
  invoice: CustomerBillingDetail;
  payment: CustomerBillingPayment;
  onSuccess: () => void;
  onCancel: () => void;
}

// Records what the buying company paid against the invoice, on both companies' books; starts on what is outstanding
export const RecordSettlementDialog: React.FC<RecordSettlementDialogProps> = ({
  invoice,
  payment,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<RecordSettlementFormValues, unknown, RecordSettlementData>({
    resolver: zodResolver(recordSettlementSchema),
    defaultValues: {
      amount: payment.outstanding,
      method: SettlementMethodValues.BANK_TRANSFER,
      reference: '',
    },
  });
  const settlementMutation = useCreateCustomerBillingSettlement({ onSuccess });

  return (
    <Form
      form={form}
      mutation={settlementMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: invoice.id, ...data })}
    >
      <CurrencyField name="amount" label="Amount" currencyCode={invoice.totalAmount.currency} />
      <DatePicker name="paymentDate" label="Date" minDate={parseISO(invoice.invoiceDate)} />
      <Select name="method" label="Method" options={METHOD_OPTIONS} />
      <TextField name="reference" label="Reference (optional)" placeholder="e.g. UTR 412345678901" />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Recording...">
          Record Settlement
        </Button>
      </DialogActions>
    </Form>
  );
};
