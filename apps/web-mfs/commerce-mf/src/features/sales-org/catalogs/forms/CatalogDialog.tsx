import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { Switch } from '@vritti/quantum-ui/Switch';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useCreateCatalog, useUpdateCatalog } from '@/hooks/sales-org/catalogs';
import {
  type CatalogData,
  type CreateCatalogFormData,
  createCatalogSchema,
  type UpdateCatalogFormData,
  updateCatalogSchema,
} from '@/schemas/catalogs';
import { DistributionChannelSelector } from '@/selectors/distribution-channel';
import { PricingSchemeSelector } from '@/selectors/pricing-scheme';

interface DialogProps {
  onSuccess: () => void;
  onCancel: () => void;
}

export const AddCatalogDialog: React.FC<DialogProps> = ({ onSuccess, onCancel }) => {
  const form = useForm<CreateCatalogFormData>({
    resolver: zodResolver(createCatalogSchema),
    defaultValues: { name: '', taxInclusive: false },
  });
  const createMutation = useCreateCatalog({ onSuccess });

  return (
    <Form form={form} mutation={createMutation} resetOnSuccess onCancel={onCancel}>
      <div className="space-y-4">
        <DistributionChannelSelector name="distributionChannelId" />
        <TextField name="name" label="Name" placeholder="e.g. Retail" />
        <PricingSchemeSelector name="pricingSchemeId" />
        <Switch
          name="taxInclusive"
          label="Prices Include Tax"
          description="The prices this catalog gives already contain tax"
        />
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Add Catalog
        </Button>
      </DialogActions>
    </Form>
  );
};

// The channel is fixed once the catalog exists, so it is only on the add form
export const EditCatalogDialog: React.FC<DialogProps & { catalog: CatalogData }> = ({
  catalog,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<UpdateCatalogFormData>({
    resolver: zodResolver(updateCatalogSchema),
    defaultValues: {
      name: catalog.name,
      pricingSchemeId: catalog.pricingSchemeId,
      taxInclusive: catalog.taxInclusive,
    },
  });
  const updateMutation = useUpdateCatalog({ onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: catalog.id, data })}
    >
      <div className="space-y-4">
        <TextField name="name" label="Name" placeholder="e.g. Retail" />
        <PricingSchemeSelector name="pricingSchemeId" />
        <Switch
          name="taxInclusive"
          label="Prices Include Tax"
          description="The prices this catalog gives already contain tax"
        />
      </div>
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
