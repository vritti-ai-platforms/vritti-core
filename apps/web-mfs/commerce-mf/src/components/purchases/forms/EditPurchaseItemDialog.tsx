import { Button } from '@vritti/quantum-ui/Button';
import { DatePicker } from '@vritti/quantum-ui/Date';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { ItemQuantityField } from '@/components/inventory-items/ItemQuantityField';
import {
  type PurchaseDetail,
  type PurchaseItem,
  type UpdatePurchaseItemFormData,
  updatePurchaseItemSchema,
} from '@/schemas/purchases';
import { isProcessing, type PurchasesBinding } from '../bindings';
import { isBuying } from '../purchaseState';
import { useLatestOrderDate } from './useLatestOrderDate';

interface EditPurchaseItemDialogProps {
  binding: PurchasesBinding;
  purchase: PurchaseDetail;
  item: Pick<
    PurchaseItem,
    'id' | 'inventoryItemId' | 'siteId' | 'primaryQty' | 'neededBy' | 'defaultOrderDate' | 'notes'
  >;
  onSuccess: () => void;
  onCancel: () => void;
}

// Changes how much of an item the purchase needs, by when, and its notes; the workspace that buys it also sets its
// order date
export const EditPurchaseItemDialog: React.FC<EditPurchaseItemDialogProps> = ({
  binding,
  purchase,
  item,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<UpdatePurchaseItemFormData>({
    resolver: zodResolver(updatePurchaseItemSchema),
    defaultValues: {
      primaryQty: item.primaryQty,
      neededBy: item.neededBy,
      defaultOrderDate: item.defaultOrderDate,
      notes: item.notes ?? '',
    },
  });
  const latestOrderDate = useLatestOrderDate(item.siteId);
  const setsOrderDate = isProcessing(binding) && isBuying(purchase);
  const updateMutation = binding.useUpdateItem({ onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => {
        const defaultOrderDate = data.defaultOrderDate || null;
        return {
          id: purchase.id,
          itemId: item.id,
          primaryQty: data.primaryQty,
          neededBy: data.neededBy || null,
          ...(setsOrderDate && defaultOrderDate !== item.defaultOrderDate ? { defaultOrderDate } : {}),
          notes: data.notes.trim() || null,
        };
      }}
    >
      <ItemQuantityField name="primaryQty" label="Quantity" inventoryItemId={item.inventoryItemId} positive nonZero />
      <div className="grid grid-cols-2 gap-4">
        <DatePicker name="neededBy" label="Needed By" />
        {setsOrderDate && <DatePicker name="defaultOrderDate" label="Order Date" maxDate={latestOrderDate} clearable />}
      </div>
      <TextArea name="notes" label="Notes" />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save Item
        </Button>
      </DialogActions>
    </Form>
  );
};
