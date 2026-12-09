import { Button } from '@vritti/quantum-ui/Button';
import { DatePicker } from '@vritti/quantum-ui/DatePicker';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { parseISO } from '@vritti/quantum-ui/date-fns';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { Switch } from '@vritti/quantum-ui/Switch';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useAddSupplierSiteItem } from '@/hooks/purchasing-org/suppliers';
import { type AddSupplierSiteItemFormData, addSupplierSiteItemSchema } from '@/schemas/suppliers';
import { SiteSelector } from '@/selectors/site';
import { SupplierItemSelector } from '@/selectors/supplier-item';

interface AddSourceListEntryDialogProps {
  supplierId: string;
  onSuccess: () => void;
  onCancel: () => void;
}

// Puts one of the supplier's items on the source list of a site of the purchasing organization
export const AddSourceListEntryDialog: React.FC<AddSourceListEntryDialogProps> = ({
  supplierId,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<AddSupplierSiteItemFormData>({
    resolver: zodResolver(addSupplierSiteItemSchema),
    defaultValues: { isPreferred: false, isBlocked: false },
  });
  const validFrom = useWatch({ control: form.control, name: 'validFrom' });
  const addMutation = useAddSupplierSiteItem(supplierId, { onSuccess });

  return (
    <Form
      form={form}
      mutation={addMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        itemId: data.supplierItemId,
        data: {
          siteId: data.siteId,
          isPreferred: data.isPreferred,
          isBlocked: data.isBlocked,
          validFrom: data.validFrom ?? null,
          validTo: data.validTo ?? null,
        },
      })}
    >
      <FormSection title="Source List" contentClassName="block">
        <div className="flex flex-col gap-4">
          <SupplierItemSelector name="supplierItemId" label="Item" mode="plain" supplierId={supplierId} />
          <SiteSelector name="siteId" label="Site" placeholder="Select a site of the purchasing organization" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
            description="The site can't order the item from this supplier while blocked"
          />
        </div>
      </FormSection>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add to Source List
        </Button>
      </DialogActions>
    </Form>
  );
};
