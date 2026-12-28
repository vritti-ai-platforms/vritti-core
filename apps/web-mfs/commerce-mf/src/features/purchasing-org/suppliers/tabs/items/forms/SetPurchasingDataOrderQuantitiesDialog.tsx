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
  type SetPurchasingDataOrderQuantitiesFormData,
  setPurchasingDataOrderQuantitiesSchema,
} from '@/schemas/suppliers';

interface SetPurchasingDataOrderQuantitiesDialogProps {
  supplierId: string;
  targets: PurchasingDataTarget[];
  onSuccess: () => void;
  onCancel: () => void;
}

// Sets one minimum order, order multiple or both for the picked items at the table's site; an empty field and their lead
// times are left as they are
export const SetPurchasingDataOrderQuantitiesDialog: React.FC<SetPurchasingDataOrderQuantitiesDialogProps> = ({
  supplierId,
  targets,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<SetPurchasingDataOrderQuantitiesFormData>({
    resolver: zodResolver(setPurchasingDataOrderQuantitiesSchema),
  });
  const mutation = useBulkSetSupplierItems(supplierId, { onSuccess });

  return (
    <Form
      form={form}
      mutation={mutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        targets,
        minOrderQuantity: data.minOrderQuantity,
        orderMultiple: data.orderMultiple,
      })}
    >
      <TextField
        name="minOrderQuantity"
        label="Minimum Order"
        type="number"
        positive
        decimals={3}
        placeholder="e.g. 10"
        description="Empty leaves it as it is"
      />
      <TextField
        name="orderMultiple"
        label="Order in Multiples of"
        type="number"
        positive
        decimals={3}
        placeholder="e.g. 5"
        description="Empty leaves it as it is"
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
