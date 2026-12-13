import { Button } from '@vritti/quantum-ui/Button';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { minorToMajor } from '@vritti/quantum-ui/money';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useUpdateOrderCharges } from '@/hooks/site/orders';
import {
  type OrderChargesFormData,
  type OrderChargesFormValues,
  type OrderDetail,
  orderChargesSchema,
} from '@/schemas/orders';

interface OrderChargesDialogProps {
  order: OrderDetail;
  onSuccess: () => void;
  onCancel: () => void;
}

// Sets what the order charges for delivery and takes off as a discount
export const OrderChargesDialog: React.FC<OrderChargesDialogProps> = ({ order, onSuccess, onCancel }) => {
  const form = useForm<OrderChargesFormValues, unknown, OrderChargesFormData>({
    resolver: zodResolver(orderChargesSchema),
    defaultValues: {
      deliveryCharge: { currency: order.currencyCode, value: minorToMajor(order.deliveryCharge, order.currencyCode) },
      discountAmount: { currency: order.currencyCode, value: minorToMajor(order.discountAmount, order.currencyCode) },
    },
  });
  const updateMutation = useUpdateOrderCharges({ onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: order.id, ...data })}
    >
      <div className="grid grid-cols-2 gap-3">
        <CurrencyField name="deliveryCharge" label="Delivery Charge" currencyCode={order.currencyCode} />
        <CurrencyField name="discountAmount" label="Discount" currencyCode={order.currencyCode} />
      </div>
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save
        </Button>
      </DialogActions>
    </Form>
  );
};
