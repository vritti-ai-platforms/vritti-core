import { Button } from '@vritti/quantum-ui/Button';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { minorToMajor } from '@vritti/quantum-ui/money';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useUpdateOrderItem } from '@/hooks/site/orders';
import {
  type OrderDetail,
  type OrderItemData,
  type UpdateOrderItemFormData,
  type UpdateOrderItemFormValues,
  updateOrderItemSchema,
} from '@/schemas/orders';

interface EditOrderItemDialogProps {
  order: OrderDetail;
  line: OrderItemData;
  onSuccess: () => void;
  onCancel: () => void;
}

// Changes the quantity, unit price and tax rate of one line of the order
export const EditOrderItemDialog: React.FC<EditOrderItemDialogProps> = ({ order, line, onSuccess, onCancel }) => {
  const form = useForm<UpdateOrderItemFormValues, unknown, UpdateOrderItemFormData>({
    resolver: zodResolver(updateOrderItemSchema),
    defaultValues: {
      quantity: line.quantity,
      unitPrice: { currency: order.currencyCode, value: minorToMajor(line.unitPrice, order.currencyCode) },
      taxRate: line.taxRate,
    },
  });
  const updateMutation = useUpdateOrderItem({ onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: order.id, itemId: line.id, ...data })}
    >
      <div className="grid grid-cols-3 gap-3">
        <TextField name="quantity" label="Quantity" type="number" positive integer placeholder="e.g. 2" />
        <CurrencyField name="unitPrice" label="Unit Price" currencyCode={order.currencyCode} />
        <TextField name="taxRate" label="Tax Rate" type="number" step="0.01" placeholder="e.g. 5" endAdornment="%" />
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
