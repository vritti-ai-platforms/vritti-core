import { Button } from '@vritti/quantum-ui/Button';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import { DateTimePicker } from '@vritti/quantum-ui/DateTimePicker';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { RadioGroup } from '@vritti/quantum-ui/RadioGroup';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useCreateOrderManualPayment, useUpdateOrderManualPayment } from '@/hooks/site/orders';
import {
  ORDER_PAYMENT_METHOD_OPTIONS,
  type OrderDetail,
  type OrderManualPayment,
  type OrderManualPaymentFormData,
  type OrderManualPaymentFormValues,
  orderManualPaymentSchema,
  toOrderManualPaymentPayload,
} from '@/schemas/orders';

// The fields of a recorded payment, the same when it is recorded and when it is changed. A fragment rather than a
// component, so the form reaches each field
function manualPaymentFields(currencyCode: OrderDetail['currencyCode'], submitLabel: string, onCancel: () => void) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <CurrencyField name="amount" label="Amount" currencyCode={currencyCode} />
        <DateTimePicker name="paidAt" label="Paid At" maxDate={new Date()} />
      </div>
      <RadioGroup name="method" label="Method" options={ORDER_PAYMENT_METHOD_OPTIONS} orientation="horizontal" />
      <TextField name="reference" label="Reference" placeholder="e.g. UPI-412398765432" />
      <TextArea name="notes" label="Notes" placeholder="e.g. Paid by the customer's son" />
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          {submitLabel}
        </Button>
      </DialogActions>
    </>
  );
}

interface RecordPaymentDialogProps {
  order: OrderDetail;
  onSuccess: () => void;
  onCancel: () => void;
}

// Records a payment staff took for the order outside any gateway
export const RecordPaymentDialog: React.FC<RecordPaymentDialogProps> = ({ order, onSuccess, onCancel }) => {
  const form = useForm<OrderManualPaymentFormValues, unknown, OrderManualPaymentFormData>({
    resolver: zodResolver(orderManualPaymentSchema),
    defaultValues: { paidAt: new Date().toISOString(), reference: '', notes: '' },
  });
  const createMutation = useCreateOrderManualPayment({ onSuccess });

  return (
    <Form
      form={form}
      mutation={createMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: order.id, ...toOrderManualPaymentPayload(data) })}
    >
      {manualPaymentFields(order.currencyCode, 'Record Payment', onCancel)}
    </Form>
  );
};

interface EditPaymentDialogProps {
  order: OrderDetail;
  payment: OrderManualPayment;
  onSuccess: () => void;
  onCancel: () => void;
}

// Changes a payment recorded against the order
export const EditPaymentDialog: React.FC<EditPaymentDialogProps> = ({ order, payment, onSuccess, onCancel }) => {
  const form = useForm<OrderManualPaymentFormValues, unknown, OrderManualPaymentFormData>({
    resolver: zodResolver(orderManualPaymentSchema),
    defaultValues: {
      amount: payment.amount,
      method: payment.method,
      paidAt: payment.paidAt,
      reference: payment.reference ?? '',
      notes: payment.notes ?? '',
    },
  });
  const updateMutation = useUpdateOrderManualPayment({ onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: order.id, paymentId: payment.id, ...toOrderManualPaymentPayload(data) })}
    >
      {manualPaymentFields(order.currencyCode, 'Save', onCancel)}
    </Form>
  );
};
