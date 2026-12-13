import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { RadioGroup } from '@vritti/quantum-ui/RadioGroup';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useSetOrderPaymentStatus } from '@/hooks/site/orders';
import {
  isStaffPaymentStatus,
  type OrderDetail,
  type SetOrderPaymentStatusFormData,
  STAFF_PAYMENT_STATUS_OPTIONS,
  setOrderPaymentStatusSchema,
} from '@/schemas/orders';
import { OrderPaymentSummary } from '../../components/OrderPaymentSummary';

interface SetPaymentStatusDialogProps {
  order: OrderDetail;
  onSuccess: () => void;
  onCancel: () => void;
}

// Sets where the order's money stands, as staff say, with the recorded payments against the total beside it
export const SetPaymentStatusDialog: React.FC<SetPaymentStatusDialogProps> = ({ order, onSuccess, onCancel }) => {
  const form = useForm<SetOrderPaymentStatusFormData>({
    resolver: zodResolver(setOrderPaymentStatusSchema),
    defaultValues: isStaffPaymentStatus(order.paymentStatus) ? { paymentStatus: order.paymentStatus } : {},
  });
  const setMutation = useSetOrderPaymentStatus({ onSuccess });

  return (
    <Form
      form={form}
      mutation={setMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: order.id, ...data })}
    >
      <OrderPaymentSummary order={order} />
      <RadioGroup name="paymentStatus" label="Payment Status" options={STAFF_PAYMENT_STATUS_OPTIONS} />
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Set Status
        </Button>
      </DialogActions>
    </Form>
  );
};
