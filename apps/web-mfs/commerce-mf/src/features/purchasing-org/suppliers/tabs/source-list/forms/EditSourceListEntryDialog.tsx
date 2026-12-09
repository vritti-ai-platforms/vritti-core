import { Button } from '@vritti/quantum-ui/Button';
import { DatePicker } from '@vritti/quantum-ui/DatePicker';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { parseISO } from '@vritti/quantum-ui/date-fns';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { Switch } from '@vritti/quantum-ui/Switch';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useUpdateSupplierSiteItem } from '@/hooks/purchasing-org/suppliers';
import {
  type SupplierSiteItemRow,
  type UpdateSupplierSiteItemFormData,
  updateSupplierSiteItemSchema,
} from '@/schemas/suppliers';

interface EditSourceListEntryDialogProps {
  supplierId: string;
  itemId: string;
  supplierSiteItem: SupplierSiteItemRow;
  onSuccess: () => void;
  onCancel: () => void;
}

// Changes whether a site prefers or blocks the supplier for the item, and when the entry is in force
export const EditSourceListEntryDialog: React.FC<EditSourceListEntryDialogProps> = ({
  supplierId,
  itemId,
  supplierSiteItem,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<UpdateSupplierSiteItemFormData>({
    resolver: zodResolver(updateSupplierSiteItemSchema),
    defaultValues: {
      isPreferred: supplierSiteItem.isPreferred,
      isBlocked: supplierSiteItem.isBlocked,
      validFrom: supplierSiteItem.validFrom,
      validTo: supplierSiteItem.validTo,
    },
  });
  const validFrom = useWatch({ control: form.control, name: 'validFrom' });

  const updateMutation = useUpdateSupplierSiteItem(supplierId, itemId, { onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        supplierSiteItemId: supplierSiteItem.id,
        data: {
          isPreferred: data.isPreferred,
          isBlocked: data.isBlocked,
          validFrom: data.validFrom ?? null,
          validTo: data.validTo ?? null,
        },
      })}
    >
      <FormSection title="Source List" contentClassName="block">
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <DatePicker name="validFrom" label="Valid From (optional)" />
            <DatePicker
              name="validTo"
              label="Valid To (optional)"
              minDate={validFrom ? parseISO(validFrom) : undefined}
            />
          </div>
          <Switch
            name="isPreferred"
            label="Preferred supplier"
            description="Replaces any other preferred supplier for this item at the site"
          />
          <Switch
            name="isBlocked"
            label="Blocked"
            description="The site does not buy the item from this supplier while blocked"
          />
        </div>
      </FormSection>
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
