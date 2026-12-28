import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useWeighOutboundDeliveryPick } from '@/hooks/site/outbound-deliveries';
import {
  type OutboundDeliveryNotPackedRow,
  type WeighOutboundDeliveryPickFormData,
  type WeighOutboundDeliveryPickFormValues,
  weighOutboundDeliveryPickSchema,
} from '@/schemas/outbound-deliveries';

interface WeighOutboundDeliveryPickDialogProps {
  deliveryId: string;
  pick: OutboundDeliveryNotPackedRow;
  onSuccess: () => void;
  onCancel: () => void;
}

// Takes what a pick's pieces weigh on the scale, in place of what their batch says
export const WeighOutboundDeliveryPickDialog: React.FC<WeighOutboundDeliveryPickDialogProps> = ({
  deliveryId,
  pick,
  onSuccess,
  onCancel,
}) => {
  const weighMutation = useWeighOutboundDeliveryPick({ onSuccess });
  const form = useForm<WeighOutboundDeliveryPickFormValues, unknown, WeighOutboundDeliveryPickFormData>({
    resolver: zodResolver(weighOutboundDeliveryPickSchema),
    defaultValues: pick.weighedQuantity === null ? {} : { quantity: pick.weighedQuantity },
  });

  return (
    <Form
      form={form}
      mutation={weighMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: deliveryId, allocationId: pick.allocationId, quantity: data.quantity })}
    >
      <TextField
        name="quantity"
        type="number"
        decimals={3}
        label={pick.weighedUomSymbol ? `Weight (${pick.weighedUomSymbol})` : 'Weight'}
      />
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save Weight
        </Button>
      </DialogActions>
    </Form>
  );
};
