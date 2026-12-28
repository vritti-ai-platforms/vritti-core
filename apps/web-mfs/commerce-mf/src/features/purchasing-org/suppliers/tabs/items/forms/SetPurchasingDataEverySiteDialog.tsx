import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useBulkSetSupplierItems } from '@/hooks/purchasing-org/suppliers';
import { type SetPurchasingDataEverySiteFormData, setPurchasingDataEverySiteSchema } from '@/schemas/suppliers';

interface SetPurchasingDataEverySiteDialogProps {
  supplierId: string;
  supplierItemIds: string[];
  onSuccess: () => void;
  onCancel: () => void;
}

// Sets the purchasing org's lead time, minimum order or order multiple for the picked items at every site; an empty
// field is left as it is
export const SetPurchasingDataEverySiteDialog: React.FC<SetPurchasingDataEverySiteDialogProps> = ({
  supplierId,
  supplierItemIds,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<SetPurchasingDataEverySiteFormData>({
    resolver: zodResolver(setPurchasingDataEverySiteSchema),
  });
  const mutation = useBulkSetSupplierItems(supplierId, { onSuccess });

  return (
    <Form
      form={form}
      mutation={mutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        targets: supplierItemIds.map((supplierItemId) => ({ supplierItemId, siteId: null })),
        leadTimeDays: data.leadTimeDays,
        minOrderQuantity: data.minOrderQuantity,
        orderMultiple: data.orderMultiple,
      })}
    >
      <TextField
        name="leadTimeDays"
        label="Lead Time (days)"
        type="number"
        integer
        min={0}
        max={365}
        placeholder="e.g. 5"
        description="Empty leaves it as it is"
      />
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
