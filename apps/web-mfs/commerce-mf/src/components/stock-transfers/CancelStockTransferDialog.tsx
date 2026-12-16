import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import {
  type StockTransferDetail,
  type StockTransferReasonFormData,
  stockTransferReasonSchema,
} from '@/schemas/stock-transfers';
import type { UseCancelStockTransfer } from './bindings';

interface CancelStockTransferDialogProps {
  transfer: StockTransferDetail;
  useCancel: UseCancelStockTransfer;
  onSuccess: () => void;
  onCancel: () => void;
}

// Cancels the transfer, saving why with it
export const CancelStockTransferDialog: React.FC<CancelStockTransferDialogProps> = ({
  transfer,
  useCancel,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<StockTransferReasonFormData>({
    resolver: zodResolver(stockTransferReasonSchema),
    defaultValues: { reason: '' },
  });
  const cancelMutation = useCancel({ onSuccess });

  return (
    <Form
      form={form}
      mutation={cancelMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: transfer.id, reason: data.reason })}
    >
      <TextArea
        name="reason"
        label="Reason"
        placeholder="e.g. Bought from a supplier instead"
        description="Saved with the transfer"
      />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Keep Transfer
        </Button>
        <Button type="submit" variant="destructive" loadingText="Cancelling...">
          Cancel Transfer
        </Button>
      </DialogActions>
    </Form>
  );
};
