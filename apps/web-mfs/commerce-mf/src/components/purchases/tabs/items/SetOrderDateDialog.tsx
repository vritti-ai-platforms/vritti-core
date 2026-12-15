import { Button } from '@vritti/quantum-ui/Button';
import { DatePicker } from '@vritti/quantum-ui/DatePicker';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { uniq } from '@vritti/quantum-ui/lodash';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import {
  type PurchaseDetail,
  type PurchaseItemTableRow,
  type SetPurchaseItemsOrderDateFormData,
  setPurchaseItemsOrderDateSchema,
} from '@/schemas/purchases';
import type { ProcessingPurchasesBinding } from '../../bindings';
import { useLatestOrderDate } from '../../forms/useLatestOrderDate';

interface SetOrderDateDialogProps {
  binding: ProcessingPurchasesBinding;
  purchase: PurchaseDetail;
  items: Pick<PurchaseItemTableRow, 'id' | 'defaultOrderDate'>[];
  onSuccess: () => void;
  onCancel: () => void;
}

export const SetOrderDateDialog: React.FC<SetOrderDateDialogProps> = ({
  binding,
  purchase,
  items,
  onSuccess,
  onCancel,
}) => {
  const [sharedOrderDate, ...others] = uniq(items.map((item) => item.defaultOrderDate));
  const form = useForm<SetPurchaseItemsOrderDateFormData>({
    resolver: zodResolver(setPurchaseItemsOrderDateSchema),
    defaultValues: others.length === 0 && sharedOrderDate ? { defaultOrderDate: sharedOrderDate } : {},
  });
  const defaultOrderDate = useWatch({ control: form.control, name: 'defaultOrderDate' });
  const latestOrderDate = useLatestOrderDate();
  const setMutation = binding.processing.useSetItemsDefaultOrderDate({ onSuccess });

  return (
    <Form
      form={form}
      mutation={setMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        id: purchase.id,
        purchaseItemIds: items.map((item) => item.id),
        defaultOrderDate: data.defaultOrderDate || null,
      })}
    >
      <DatePicker name="defaultOrderDate" label="Order Date" maxDate={latestOrderDate} clearable />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          {defaultOrderDate ? 'Set Order Date' : 'Clear Order Date'}
        </Button>
      </DialogActions>
    </Form>
  );
};
