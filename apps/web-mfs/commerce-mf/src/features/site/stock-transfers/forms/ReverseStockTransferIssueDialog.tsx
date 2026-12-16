import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useReverseStockTransferIssue } from '@/hooks/site/stock-transfers';
import {
  type ReverseStockTransferIssueFormData,
  reverseStockTransferIssueSchema,
  type StockTransferIssueRow,
} from '@/schemas/stock-transfers';

interface ReverseStockTransferIssueDialogProps {
  transferId: string;
  issue: StockTransferIssueRow;
  onSuccess: () => void;
  onCancel: () => void;
}

// Takes back an issue nothing of which has arrived, with the reason saved
export const ReverseStockTransferIssueDialog: React.FC<ReverseStockTransferIssueDialogProps> = ({
  transferId,
  issue,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<ReverseStockTransferIssueFormData>({
    resolver: zodResolver(reverseStockTransferIssueSchema),
    defaultValues: { reason: '' },
  });
  const reverseMutation = useReverseStockTransferIssue({ onSuccess });

  return (
    <Form
      form={form}
      mutation={reverseMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: transferId, issueId: issue.id, reason: data.reason })}
    >
      <TextArea name="reason" label="Reason" placeholder="e.g. Sent by mistake" />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" variant="destructive" loadingText="Reversing...">
          Reverse Issue
        </Button>
      </DialogActions>
    </Form>
  );
};
