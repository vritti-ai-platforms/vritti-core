import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { Select } from '@vritti/quantum-ui/Select';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import {
  type GoodsReceiptData,
  TRANSIT_LOSS_BEARER_OPTIONS,
  type UpdateGoodsReceiptFormData,
  updateGoodsReceiptSchema,
} from '@/schemas/goods-receipts';
import { InboundDeliverySourceValues } from '@/schemas/inbound-deliveries';
import type { UseUpdateGoodsReceipt } from '../types';

interface UpdateGoodsReceiptDialogProps {
  useUpdate: UseUpdateGoodsReceipt;
  receipt: GoodsReceiptData;
  onSuccess: () => void;
  onCancel: () => void;
}

// Edits a draft receipt's notes and, receiving from another of our sites, why stock is written off and — from another of
// our companies — whose loss it is; the supplier's delivery note belongs to its inbound delivery and is edited there
export const UpdateGoodsReceiptDialog: React.FC<UpdateGoodsReceiptDialogProps> = ({
  useUpdate,
  receipt,
  onSuccess,
  onCancel,
}) => {
  const shipped = receipt.deliverySource === InboundDeliverySourceValues.SHIPPED;
  const form = useForm<UpdateGoodsReceiptFormData>({
    resolver: zodResolver(updateGoodsReceiptSchema),
    defaultValues: {
      notes: receipt.notes ?? '',
      writeOffReason: receipt.writeOffReason ?? '',
      ...(receipt.transitLossBorneBy ? { transitLossBorneBy: receipt.transitLossBorneBy } : {}),
    },
  });
  const updateMutation = useUpdate(receipt.id, { onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      resetOnSuccess={false}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        notes: data.notes.trim() || null,
        ...(shipped ? { writeOffReason: data.writeOffReason.trim() || null } : {}),
        ...(receipt.suppliedByOtherCompany ? { transitLossBorneBy: data.transitLossBorneBy ?? null } : {}),
      })}
    >
      <TextArea name="notes" label="Notes" placeholder="Optional notes" />
      {shipped && (
        <TextArea name="writeOffReason" label="Write-off Reason" placeholder="e.g. Two cartons crushed in the van" />
      )}
      {receipt.suppliedByOtherCompany && (
        <Select
          name="transitLossBorneBy"
          label="Whose Loss"
          placeholder="Select whose loss it is"
          options={TRANSIT_LOSS_BEARER_OPTIONS}
          clearable
        />
      )}
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save Changes
        </Button>
      </DialogActions>
    </Form>
  );
};
