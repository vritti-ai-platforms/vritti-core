import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useBulkSetSupplierItems } from '@/hooks/purchasing-org/suppliers';
import {
  type PurchasingDataTarget,
  type SetPurchasingDataLeadTimeFormData,
  setPurchasingDataLeadTimeSchema,
} from '@/schemas/suppliers';

interface SetPurchasingDataLeadTimeDialogProps {
  supplierId: string;
  targets: PurchasingDataTarget[];
  onSuccess: () => void;
  onCancel: () => void;
}

// Sets one lead time for the picked items at the table's site, leaving their minimum orders as they are
export const SetPurchasingDataLeadTimeDialog: React.FC<SetPurchasingDataLeadTimeDialogProps> = ({
  supplierId,
  targets,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<SetPurchasingDataLeadTimeFormData>({ resolver: zodResolver(setPurchasingDataLeadTimeSchema) });
  const mutation = useBulkSetSupplierItems(supplierId, { onSuccess });

  return (
    <Form
      form={form}
      mutation={mutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ targets, leadTimeDays: data.leadTimeDays })}
    >
      <TextField
        name="leadTimeDays"
        label="Lead Time (days)"
        type="number"
        integer
        min={0}
        max={365}
        placeholder="e.g. 5"
      />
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
