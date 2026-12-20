import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { RadioGroup } from '@vritti/quantum-ui/RadioGroup';
import { Switch } from '@vritti/quantum-ui/Switch';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useUndoOutboundDeliveryPacking } from '@/hooks/site/outbound-deliveries';
import { LocationRoleValues } from '@/schemas/locations';
import {
  toUndoOutboundDeliveryPackingPayload,
  UNDO_PACKING_STOCK_OPTIONS,
  type UndoOutboundDeliveryPackingFormData,
  UndoPackingStockValues,
  undoOutboundDeliveryPackingSchema,
} from '@/schemas/outbound-deliveries';
import { LocationSelector } from '@/selectors/location';

interface UndoOrderPackingDialogProps {
  deliveryId: string;
  onSuccess: () => void;
  onCancel: () => void;
}

// Sends an delivery back to Packing, its packed stock kept in the shipping area or moved to a storage location
export const UndoOutboundDeliveryPackingDialog: React.FC<UndoOrderPackingDialogProps> = ({
  deliveryId,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<UndoOutboundDeliveryPackingFormData>({
    resolver: zodResolver(undoOutboundDeliveryPackingSchema),
    defaultValues: { stock: UndoPackingStockValues.KEEP, clearShippingArea: true },
  });
  const stock = useWatch({ control: form.control, name: 'stock' });
  const undoMutation = useUndoOutboundDeliveryPacking({ onSuccess });

  return (
    <Form
      form={form}
      mutation={undoMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: deliveryId, ...toUndoOutboundDeliveryPackingPayload(data) })}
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
