import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import {
  type PurchaseOrderDetail,
  type RejectPurchaseOrderFormData,
  rejectPurchaseOrderSchema,
} from '@/schemas/purchase-orders';
import type { PurchaseOrdersBinding } from '../bindings';

interface RejectPurchaseOrderDialogProps {
  binding: PurchaseOrdersBinding;
  purchaseOrder: PurchaseOrderDetail;
  onSuccess: () => void;
  onCancel: () => void;
}

// Rejects an order waiting for approval back to draft with the reason shown on its overview
export const RejectPurchaseOrderDialog: React.FC<RejectPurchaseOrderDialogProps> = ({
  binding,
  purchaseOrder,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<RejectPurchaseOrderFormData>({
    resolver: zodResolver(rejectPurchaseOrderSchema),
    defaultValues: { reason: '' },
  });
  const rejectMutation = binding.useReject({ onSuccess });

  return (
    <Form
      form={form}
      mutation={rejectMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: purchaseOrder.id, reason: data.reason })}
    >
      <TextArea
        name="reason"
        label="Reason"
        placeholder="e.g. Order the smaller pack — this quantity is more than the site needs this month"
        description="Shown on the order until it is sent again"
      />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" variant="destructive" loadingText="Rejecting...">
          Reject
        </Button>
      </DialogActions>
    </Form>
  );
};
