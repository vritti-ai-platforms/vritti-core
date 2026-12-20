import { Button } from '@vritti/quantum-ui/Button';
import { DatePicker } from '@vritti/quantum-ui/DatePicker';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useSetOutboundDeliveryTransportDocument } from '@/hooks/site/outbound-deliveries';
import {
  type OutboundDeliveryTransportDocument,
  type SetOutboundDeliveryTransportDocumentFormData,
  setOutboundDeliveryTransportDocumentSchema,
} from '@/schemas/outbound-deliveries';

interface SetTransportDocumentDialogProps {
  deliveryId: string;
  document: OutboundDeliveryTransportDocument;
  onSuccess: () => void;
  onCancel: () => void;
}

// Records the transport document the delivery's next delivery travels with, in place of any recorded before
export const SetTransportDocumentDialog: React.FC<SetTransportDocumentDialogProps> = ({
  deliveryId,
  document,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<SetOutboundDeliveryTransportDocumentFormData>({
    resolver: zodResolver(setOutboundDeliveryTransportDocumentSchema),
    defaultValues: {
      number: document.number ?? '',
      ...(document.date ? { date: document.date } : {}),
    },
  });
  const mutation = useSetOutboundDeliveryTransportDocument({ onSuccess });

  return (
    <Form
      form={form}
      mutation={mutation}
      resetOnSuccess={false}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: deliveryId, number: data.number.trim(), date: data.date })}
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
