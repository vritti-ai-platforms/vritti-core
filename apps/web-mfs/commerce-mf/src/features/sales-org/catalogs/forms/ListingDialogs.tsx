import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { z, zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import {
  useAddCatalogCategoryListings,
  useAddCatalogListings,
  useSetCatalogListingDeliveringSite,
} from '@/hooks/sales-org/catalogs';
import {
  type AddCatalogCategoryListingsFormData,
  addCatalogCategoryListingsSchema,
  type CatalogListingData,
  type SetListingDeliveringSiteFormData,
  setListingDeliveringSiteSchema,
} from '@/schemas/catalogs';
import { CategorySelector } from '@/selectors/category';
import { OfferingVariantSelector } from '@/selectors/offering-variant';
import { SiteSelector } from '@/selectors/site';

interface DialogProps {
  catalogId: string;
  onSuccess: () => void;
  onCancel: () => void;
}

const addVariantListingSchema = z.object({ offeringVariantId: z.uuid('Variant is required') });
type AddVariantListingFormData = z.infer<typeof addVariantListingSchema>;

// Lists one variant the catalog does not carry yet
export const AddVariantListingDialog: React.FC<DialogProps> = ({ catalogId, onSuccess, onCancel }) => {
  const form = useForm<AddVariantListingFormData>({ resolver: zodResolver(addVariantListingSchema) });
  const addMutation = useAddCatalogListings({ onSuccess });

  return (
    <Form
      form={form}
      mutation={addMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({ catalogId, offeringVariantIds: [data.offeringVariantId] })}
    >
      <OfferingVariantSelector name="offeringVariantId" catalogId={catalogId} />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Listing...">
          List Variant
        </Button>
      </DialogActions>
    </Form>
  );
};

// Lists every active variant of one category
export const AddCategoryListingsDialog: React.FC<DialogProps> = ({ catalogId, onSuccess, onCancel }) => {
  const form = useForm<AddCatalogCategoryListingsFormData>({
    resolver: zodResolver(addCatalogCategoryListingsSchema),
  });
  const addMutation = useAddCatalogCategoryListings({ onSuccess });

  return (
    <Form
      form={form}
      mutation={addMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({ catalogId, categoryId: data.categoryId })}
    >
      <CategorySelector name="categoryId" />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Listing...">
          List Category
        </Button>
      </DialogActions>
    </Form>
  );
};

// Sets or clears the site one listing ships from by default
export const ListingDeliveringSiteDialog: React.FC<{
  listing: CatalogListingData;
  onSuccess: () => void;
  onCancel: () => void;
}> = ({ listing, onSuccess, onCancel }) => {
  const form = useForm<SetListingDeliveringSiteFormData>({
    resolver: zodResolver(setListingDeliveringSiteSchema),
    defaultValues: listing.deliveringSiteId ? { deliveringSiteId: listing.deliveringSiteId } : {},
  });
  const setMutation = useSetCatalogListingDeliveringSite({ onSuccess });

  return (
    <Form
      form={form}
      mutation={setMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: listing.id, deliveringSiteId: data.deliveringSiteId })}
    >
      <SiteSelector name="deliveringSiteId" label="Delivering Site" clearable />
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
