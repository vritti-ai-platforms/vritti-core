import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useChangeStockTransferNotes } from '@/hooks/site/stock-transfers';
import {
  type StockTransferDetail,
  type StockTransferNotesFormData,
  stockTransferNotesSchema,
} from '@/schemas/stock-transfers';

interface ChangeStockTransferNotesDialogProps {
  transfer: StockTransferDetail;
  onSuccess: () => void;
  onCancel: () => void;
}

// Changes the notes both sites see on the transfer; clearing them removes them
export const ChangeStockTransferNotesDialog: React.FC<ChangeStockTransferNotesDialogProps> = ({
  transfer,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<StockTransferNotesFormData>({
    resolver: zodResolver(stockTransferNotesSchema),
    defaultValues: { notes: transfer.notes ?? '' },
  });
  const notesMutation = useChangeStockTransferNotes({ onSuccess });

  return (
    <Form
      form={form}
      mutation={notesMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: transfer.id, notes: data.notes.trim() || null })}
    >
      <TextArea name="notes" label="Notes" placeholder="Anything the supplying site should know" />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save Notes
        </Button>
      </DialogActions>
    </Form>
  );
};
