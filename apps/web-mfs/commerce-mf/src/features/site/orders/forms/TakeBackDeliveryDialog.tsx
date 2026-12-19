import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useReverseOrderDelivery } from '@/hooks/site/orders';
import { LocationRoleValues } from '@/schemas/locations';
import { type ReverseOrderDeliveryFormData, reverseOrderDeliverySchema } from '@/schemas/orders';
import { LocationSelector } from '@/selectors/location';

interface TakeBackDeliveryDialogProps {
  orderId: string;
  deliveryId: string;
  onSuccess: () => void;
  onCancel: () => void;
}

// Takes a delivery back into a storage location of this site; both invoices are credited and the order ships it again
export const TakeBackDeliveryDialog: React.FC<TakeBackDeliveryDialogProps> = ({
  orderId,
  deliveryId,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<ReverseOrderDeliveryFormData>({ resolver: zodResolver(reverseOrderDeliverySchema) });
  const mutation = useReverseOrderDelivery({ onSuccess });

  return (
    <Form
      form={form}
      mutation={mutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: orderId, deliveryId, returnLocationId: data.returnLocationId })}
    >
      <LocationSelector
        name="returnLocationId"
        label="Put Back Into"
        placeholder="Select location"
        roles={[LocationRoleValues.STORAGE, LocationRoleValues.RESERVED_STORAGE]}
      />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" variant="destructive" loadingText="Taking back...">
          Take Back
        </Button>
      </DialogActions>
    </Form>
  );
};
