import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useVerifyOrderPick } from '@/hooks/site/orders';
import { type VerifyOrderPickFormData, verifyOrderPickSchema } from '@/schemas/orders';

interface VerifyOrderPickDialogProps {
  orderId: string;
  onSuccess: () => void;
  onCancel: () => void;
}

// Verifies a serial-numbered unit by typing the number read off it, for a store that packs without a scanner
export const VerifyOrderPickDialog: React.FC<VerifyOrderPickDialogProps> = ({ orderId, onSuccess, onCancel }) => {
  const form = useForm<VerifyOrderPickFormData>({
    resolver: zodResolver(verifyOrderPickSchema),
    defaultValues: { code: '' },
  });
  const verifyMutation = useVerifyOrderPick({ onSuccess });

  return (
    <Form
      form={form}
      mutation={verifyMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: orderId, code: data.code })}
    >
      <TextField name="code" label="Serial number" placeholder="As printed on the unit" autoFocus />
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loadingText="Verifying...">
          Verify
        </Button>
      </DialogActions>
    </Form>
  );
};
