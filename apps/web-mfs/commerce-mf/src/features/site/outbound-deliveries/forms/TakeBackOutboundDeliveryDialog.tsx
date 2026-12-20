import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useReverseOutboundDelivery } from '@/hooks/site/outbound-deliveries';
import { LocationRoleValues } from '@/schemas/locations';
import { type ReverseOutboundDeliveryFormData, reverseOutboundDeliverySchema } from '@/schemas/outbound-deliveries';
import { LocationSelector } from '@/selectors/location';

interface TakeBackOutboundDeliveryDialogProps {
  deliveryId: string;
  onSuccess: () => void;
  onCancel: () => void;
}

// Takes a delivery back into a storage location of this site; both invoices are credited and the delivery ships it again
export const TakeBackOutboundDeliveryDialog: React.FC<TakeBackOutboundDeliveryDialogProps> = ({
  deliveryId,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<ReverseOutboundDeliveryFormData>({ resolver: zodResolver(reverseOutboundDeliverySchema) });
  const mutation = useReverseOutboundDelivery({ onSuccess });

  return (
    <Form
      form={form}
      mutation={mutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: deliveryId, returnLocationId: data.returnLocationId })}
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
