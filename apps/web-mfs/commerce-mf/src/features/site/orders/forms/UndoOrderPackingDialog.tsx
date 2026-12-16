import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { RadioGroup } from '@vritti/quantum-ui/RadioGroup';
import { Switch } from '@vritti/quantum-ui/Switch';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useUndoOrderPacking } from '@/hooks/site/orders';
import { LocationRoleValues } from '@/schemas/locations';
import {
  toUndoOrderPackingPayload,
  UNDO_PACKING_STOCK_OPTIONS,
  type UndoOrderPackingFormData,
  UndoPackingStockValues,
  undoOrderPackingSchema,
} from '@/schemas/orders';
import { LocationSelector } from '@/selectors/location';

interface UndoOrderPackingDialogProps {
  orderId: string;
  onSuccess: () => void;
  onCancel: () => void;
}

// Sends an order back to Packing in progress, its packed stock kept in the shipping area or moved to a storage location
export const UndoOrderPackingDialog: React.FC<UndoOrderPackingDialogProps> = ({ orderId, onSuccess, onCancel }) => {
  const form = useForm<UndoOrderPackingFormData>({
    resolver: zodResolver(undoOrderPackingSchema),
    defaultValues: { stock: UndoPackingStockValues.KEEP, clearShippingArea: true },
  });
  const stock = useWatch({ control: form.control, name: 'stock' });
  const undoMutation = useUndoOrderPacking({ onSuccess });

  return (
    <Form
      form={form}
      mutation={undoMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: orderId, ...toUndoOrderPackingPayload(data) })}
    >
      <RadioGroup name="stock" label="Packed stock" options={UNDO_PACKING_STOCK_OPTIONS} variant="card" />
      {stock === UndoPackingStockValues.MOVE && (
        <LocationSelector
          name="locationId"
          label="Storage location"
          placeholder="Where the packed stock goes"
          roles={[LocationRoleValues.STORAGE, LocationRoleValues.RESERVED_STORAGE]}
        />
      )}
      {stock === UndoPackingStockValues.MOVE && (
        <Switch
          name="clearShippingArea"
          label="Clear the packages' shipping area"
          description="The packages no longer name the shipping area their stock left."
        />
      )}
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Reopening...">
          Reopen Packing
        </Button>
      </DialogActions>
    </Form>
  );
};
