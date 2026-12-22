import { Button } from '@vritti/quantum-ui/Button';
import { DatePicker } from '@vritti/quantum-ui/Date';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { uniq } from '@vritti/quantum-ui/lodash';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import {
  type PurchaseDetail,
  type PurchaseItemTableRow,
  type SetPurchaseItemsNeededByFormData,
  setPurchaseItemsNeededBySchema,
} from '@/schemas/purchases';
import type { PurchasesBinding } from '../../bindings';

interface SetNeededByDialogProps {
  binding: PurchasesBinding;
  purchase: PurchaseDetail;
  items: Pick<PurchaseItemTableRow, 'id' | 'neededBy'>[];
  onSuccess: () => void;
  onCancel: () => void;
}

// Sets or clears the needed-by date of the ticked items in one go, starting on the date they share
export const SetNeededByDialog: React.FC<SetNeededByDialogProps> = ({
  binding,
  purchase,
  items,
  onSuccess,
  onCancel,
}) => {
  const [sharedNeededBy, ...others] = uniq(items.map((item) => item.neededBy));
  const form = useForm<SetPurchaseItemsNeededByFormData>({
    resolver: zodResolver(setPurchaseItemsNeededBySchema),
    defaultValues: others.length === 0 && sharedNeededBy ? { neededBy: sharedNeededBy } : {},
  });
  const neededBy = useWatch({ control: form.control, name: 'neededBy' });
  const setMutation = binding.useSetItemsNeededBy({ onSuccess });

  return (
    <Form
      form={form}
      mutation={setMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        id: purchase.id,
        purchaseItemIds: items.map((item) => item.id),
        neededBy: data.neededBy || null,
      })}
    >
      <DatePicker name="neededBy" label="Needed By" clearable />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          {neededBy ? 'Set Needed By' : 'Clear Needed By'}
        </Button>
      </DialogActions>
    </Form>
  );
};
