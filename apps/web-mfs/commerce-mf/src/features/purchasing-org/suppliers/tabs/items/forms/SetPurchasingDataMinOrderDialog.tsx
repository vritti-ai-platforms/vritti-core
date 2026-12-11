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
  type SetPurchasingDataMinOrderFormData,
  setPurchasingDataMinOrderSchema,
} from '@/schemas/suppliers';

interface SetPurchasingDataMinOrderDialogProps {
  supplierId: string;
  targets: PurchasingDataTarget[];
  onSuccess: () => void;
  onCancel: () => void;
}

// Sets one minimum order for the picked items at the table's site, leaving their lead times as they are
export const SetPurchasingDataMinOrderDialog: React.FC<SetPurchasingDataMinOrderDialogProps> = ({
  supplierId,
  targets,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<SetPurchasingDataMinOrderFormData>({ resolver: zodResolver(setPurchasingDataMinOrderSchema) });
  const mutation = useBulkSetSupplierItems(supplierId, { onSuccess });

  return (
    <Form
      form={form}
      mutation={mutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ targets, minOrderQuantity: data.minOrderQuantity })}
    >
      <TextField name="minOrderQuantity" label="Minimum Order" type="number" positive placeholder="e.g. 10" />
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
