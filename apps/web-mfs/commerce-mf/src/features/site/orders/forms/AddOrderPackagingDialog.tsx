import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useAddOrderPackaging } from '@/hooks/site/orders';
import { InventoryItemTypeValues } from '@/schemas/inventory-items';
import { type AddOrderPackagingFormData, addOrderPackagingSchema } from '@/schemas/orders';
import { InventoryItemSelector } from '@/selectors/inventory-item';

interface AddOrderPackagingDialogProps {
  orderId: string;
  onSuccess: () => void;
  onCancel: () => void;
}

// Adds the packaging material an order goes out in. Its stock is held for the order and leaves with it
export const AddOrderPackagingDialog: React.FC<AddOrderPackagingDialogProps> = ({ orderId, onSuccess, onCancel }) => {
  const form = useForm<AddOrderPackagingFormData>({
    resolver: zodResolver(addOrderPackagingSchema),
    defaultValues: { inventoryItemId: '', quantity: 1 },
  });
  const addMutation = useAddOrderPackaging({ onSuccess });

  return (
    <Form
      form={form}
      mutation={addMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: orderId, inventoryItemId: data.inventoryItemId, quantity: data.quantity })}
    >
      <InventoryItemSelector
        name="inventoryItemId"
        label="Packaging item"
        placeholder="Select packaging"
        types={[InventoryItemTypeValues.PACKAGING]}
      />
      <TextField name="quantity" label="Quantity" type="number" positive />
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add Packaging
        </Button>
      </DialogActions>
    </Form>
  );
};
