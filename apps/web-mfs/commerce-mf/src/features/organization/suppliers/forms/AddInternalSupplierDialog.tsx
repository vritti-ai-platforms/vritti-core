import { Button } from '@vritti/quantum-ui/Button';
import { useContextState } from '@vritti/quantum-ui/ContextBar';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { buildSlug } from '@vritti/quantum-ui/slug';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { useCreateInternalSupplier } from '@/hooks/organization/suppliers';
import { SitePickerModeValues } from '@/schemas/sites';
import { type CreateInternalSupplierFormData, createInternalSupplierSchema } from '@/schemas/suppliers';
import { PurchasingOrganizationSelector } from '@/selectors/purchasing-organization';
import { type SitePickerOption, SiteSelector } from '@/selectors/site';

interface AddInternalSupplierDialogProps {
  onSuccess: () => void;
  onCancel: () => void;
}

// Makes a site of ours a supplier to the purchasing organizations picked, then opens it
export const AddInternalSupplierDialog: React.FC<AddInternalSupplierDialogProps> = ({ onSuccess, onCancel }) => {
  const navigate = useNavigate();
  const form = useForm<CreateInternalSupplierFormData>({
    resolver: zodResolver(createInternalSupplierSchema),
    defaultValues: { purchasingOrganizationIds: [] },
  });
  // The site picked, whose name the new supplier's page is opened under
  const sitePicker = useContextState<SitePickerOption>({});
  const createMutation = useCreateInternalSupplier({
    onSuccess: (response) => {
      const site = sitePicker.selectedOption;
      onSuccess();
      if (site) navigate(buildSlug(site.label, response.data.id));
    },
  });

  return (
    <Form form={form} mutation={createMutation} resetOnSuccess onCancel={onCancel}>
      <FormSection title="Supplier" contentClassName="grid grid-cols-1 gap-4">
        <SiteSelector
          name="siteId"
          mode={SitePickerModeValues.ORGANIZATION}
          notInternalSupplier
          label="Site"
          description="The site of ours that supplies the others by stock transfer"
          context={sitePicker}
        />
        <PurchasingOrganizationSelector
          name="purchasingOrganizationIds"
          label="Purchasing Organizations"
          placeholder="Select purchasing organizations"
          description="Those that can allocate their purchases to it"
          multiple
        />
      </FormSection>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add Internal Supplier
        </Button>
      </DialogActions>
    </Form>
  );
};
