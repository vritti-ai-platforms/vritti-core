import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useCancelStockTransferItem } from '@/hooks/site/stock-transfers';
import { type StockTransferReasonFormData, stockTransferReasonSchema } from '@/schemas/stock-transfers';

interface CancelStockTransferItemDialogProps {
  transferId: string;
  itemId: string;
  onSuccess: () => void;
  onCancel: () => void;
}

// Cancels what of an item is not issued yet, saving why; what was issued stays on the transfer
export const CancelStockTransferItemDialog: React.FC<CancelStockTransferItemDialogProps> = ({
  transferId,
  itemId,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<StockTransferReasonFormData>({
    resolver: zodResolver(stockTransferReasonSchema),
    defaultValues: { reason: '' },
  });
  const cancelMutation = useCancelStockTransferItem({ onSuccess });

  return (
    <Form
      form={form}
      mutation={cancelMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: transferId, itemId, reason: data.reason })}
    >
      <TextArea
        name="reason"
        label="Reason"
        placeholder="e.g. The supplying site is out of stock"
        description="Saved with the item"
      />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Keep Remainder
        </Button>
        <Button type="submit" variant="destructive" loadingText="Cancelling...">
          Cancel Remainder
        </Button>
      </DialogActions>
    </Form>
  );
};
