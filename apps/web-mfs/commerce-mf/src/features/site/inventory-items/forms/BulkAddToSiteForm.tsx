import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type { AxiosError } from 'axios';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useBulkAddToSite } from '@/hooks/site/inventory-items';
import { type BulkAddToSiteFormData, type BulkAddToSiteItem, bulkAddToSiteSchema } from '@/schemas/site-items';
import { PurchasingGroupSelector } from '@/selectors/purchasing-group';

interface BulkAddToSiteFormProps {
  // The items to add, each with how the site restocks it
  items: BulkAddToSiteItem[];
  onSuccess: () => void;
  // Told when the site refused the request, to show each refused item's reason where the item is
  onRefused?: (error: AxiosError) => void;
  onCancel: () => void;
}

// Adds items the current site does not carry yet, each restocked as given and bought by the chosen purchasing group
export const BulkAddToSiteForm: React.FC<BulkAddToSiteFormProps> = ({ items, onSuccess, onRefused, onCancel }) => {
  const form = useForm<BulkAddToSiteFormData>({
    resolver: zodResolver(bulkAddToSiteSchema),
  });

  const addMutation = useBulkAddToSite({ onSuccess, onError: onRefused });

  return (
    <Form
      form={form}
      mutation={addMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        purchasingGroupId: data.purchasingGroupId ?? undefined,
        items,
      })}
    >
      <PurchasingGroupSelector
        name="purchasingGroupId"
        clearable
        selectFirst
        description="The desk that buys them at the site; the organization's default group when left empty"
      />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add to Site
        </Button>
      </DialogActions>
    </Form>
  );
};
