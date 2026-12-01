import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useHoldOrder } from '@/hooks/site/orders';
import { type HoldOrderFormData, holdOrderSchema } from '@/schemas/orders';

interface HoldOrderDialogProps {
  orderId: string;
  onSuccess: () => void;
  onCancel: () => void;
}

// Pauses the order with the reason whoever lifts the hold will read
export const HoldOrderDialog: React.FC<HoldOrderDialogProps> = ({ orderId, onSuccess, onCancel }) => {
  const form = useForm<HoldOrderFormData>({
    resolver: zodResolver(holdOrderSchema),
    defaultValues: { reason: '' },
  });

  const holdMutation = useHoldOrder({ onSuccess });

  return (
    <Form
      form={form}
      mutation={holdMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: orderId, reason: data.reason })}
    >
      <TextArea name="reason" label="Reason" placeholder="Why is this order paused?" />
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loadingText="Holding...">
          Put On Hold
        </Button>
      </DialogActions>
    </Form>
  );
};
