import { Button } from '@vritti/quantum-ui/Button';
import { DatePicker } from '@vritti/quantum-ui/Date';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { type AddItemsDatesFormData, addItemsDatesSchema } from '@/schemas/purchases';
import { useLatestOrderDate } from '../forms/useLatestOrderDate';

export interface AddItemsDates {
  neededBy?: string;
  defaultOrderDate?: string;
}

interface AddItemsDatesDialogProps {
  count: number;
  siteId: string | undefined;
  // Whether the workspace that buys the purchase is adding: only it sets an order date
  setsOrderDate: boolean;
  onSubmit: (dates: AddItemsDates) => Promise<void>;
  onCancel: () => void;
}

// The dates every item of a bulk add takes: when they are needed by and, for the workspace that buys them, when the
// supplier is ordered; both may stay empty
export const AddItemsDatesDialog: React.FC<AddItemsDatesDialogProps> = ({
  count,
  siteId,
  setsOrderDate,
  onSubmit,
  onCancel,
}) => {
  const form = useForm<AddItemsDatesFormData>({ resolver: zodResolver(addItemsDatesSchema), defaultValues: {} });
  const latestOrderDate = useLatestOrderDate(siteId);

  return (
    <Form
      form={form}
      onCancel={onCancel}
      onSubmit={(data) =>
        onSubmit({
          ...(data.neededBy ? { neededBy: data.neededBy } : {}),
          ...(setsOrderDate && data.defaultOrderDate ? { defaultOrderDate: data.defaultOrderDate } : {}),
        })
      }
    >
      <DatePicker name="neededBy" label="Needed By" clearable />
      {setsOrderDate && <DatePicker name="defaultOrderDate" label="Order Date" maxDate={latestOrderDate} clearable />}
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          {`Add ${pluralize('Item', count, true)}`}
        </Button>
      </DialogActions>
    </Form>
  );
};
