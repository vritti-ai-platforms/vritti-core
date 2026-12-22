import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { type PurchaseDetail, type PurchaseReasonFormData, purchaseReasonSchema } from '@/schemas/purchases';
import type { ProcessingPurchasesBinding } from '../bindings';

interface RejectPurchaseDialogProps {
  binding: ProcessingPurchasesBinding;
  purchase: PurchaseDetail;
  onSuccess: () => void;
  onCancel: () => void;
}

// Sends a submitted purchase back to its site with why, which the site sees and changes it by
export const RejectPurchaseDialog: React.FC<RejectPurchaseDialogProps> = ({
  binding,
  purchase,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<PurchaseReasonFormData>({
    resolver: zodResolver(purchaseReasonSchema),
    defaultValues: { reason: '' },
  });
  const rejectMutation = binding.processing.useReject({ onSuccess });

  return (
    <Form
      form={form}
      mutation={rejectMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: purchase.id, reason: data.reason })}
    >
      <TextArea name="reason" label="Reason" placeholder="e.g. Paracetamol quantity is too high for one month" />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" variant="destructive" loadingText="Rejecting...">
          Reject Purchase
        </Button>
      </DialogActions>
    </Form>
  );
};
