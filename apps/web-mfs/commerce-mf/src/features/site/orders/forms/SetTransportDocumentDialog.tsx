import { Button } from '@vritti/quantum-ui/Button';
import { DatePicker } from '@vritti/quantum-ui/DatePicker';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useSetOrderTransportDocument } from '@/hooks/site/orders';
import {
  type OrderTransportDocument,
  type SetOrderTransportDocumentFormData,
  setOrderTransportDocumentSchema,
} from '@/schemas/orders';

interface SetTransportDocumentDialogProps {
  orderId: string;
  document: OrderTransportDocument;
  onSuccess: () => void;
  onCancel: () => void;
}

// Records the transport document the order's next delivery travels with, in place of any recorded before
export const SetTransportDocumentDialog: React.FC<SetTransportDocumentDialogProps> = ({
  orderId,
  document,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<SetOrderTransportDocumentFormData>({
    resolver: zodResolver(setOrderTransportDocumentSchema),
    defaultValues: {
      number: document.number ?? '',
      ...(document.date ? { date: document.date } : {}),
    },
  });
  const mutation = useSetOrderTransportDocument({ onSuccess });

  return (
    <Form
      form={form}
      mutation={mutation}
      resetOnSuccess={false}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: orderId, number: data.number.trim(), date: data.date })}
    >
      <TextField name="number" label={`${document.documentName} Number`} placeholder="e.g. 331009876543" />
      <DatePicker name="date" label="Date" />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save
        </Button>
      </DialogActions>
    </Form>
  );
};
