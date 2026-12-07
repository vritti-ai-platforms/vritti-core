import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useBulkAddToSite } from '@/hooks/site/inventory-items';
import { type BulkAddToSiteFormData, bulkAddToSiteSchema } from '@/schemas/site-items';
import { PurchasingGroupSelector } from '@/selectors/purchasing-group';

interface BulkAddToSiteFormProps {
  inventoryItemIds: string[];
  onSuccess: () => void;
  onCancel: () => void;
}

// Adds the selected items the current site does not carry yet, each restocked manually until its levels are set and
// bought by the chosen purchasing group
export const BulkAddToSiteForm: React.FC<BulkAddToSiteFormProps> = ({ inventoryItemIds, onSuccess, onCancel }) => {
  const form = useForm<BulkAddToSiteFormData>({
    resolver: zodResolver(bulkAddToSiteSchema),
  });

  const addMutation = useBulkAddToSite({ onSuccess });

  return (
    <Form
      form={form}
      mutation={addMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        inventoryItemIds,
        data: { purchasingGroupId: data.purchasingGroupId ?? undefined },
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
