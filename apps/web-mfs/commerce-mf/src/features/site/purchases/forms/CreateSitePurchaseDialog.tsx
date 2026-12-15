import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useCreatePurchase } from '@/hooks/site/purchases';
import { type CreatedPurchase, type CreateSitePurchaseFormData, createSitePurchaseSchema } from '@/schemas/purchases';
import { PurchasingOrganizationSelector } from '@/selectors/purchasing-organization';

interface CreateSitePurchaseDialogProps {
  onSuccess: (purchase: CreatedPurchase) => void;
  onCancel: () => void;
}

// Raises a purchase for the site with the purchasing organization that buys it; its items are added next
export const CreateSitePurchaseDialog: React.FC<CreateSitePurchaseDialogProps> = ({ onSuccess, onCancel }) => {
  const form = useForm<CreateSitePurchaseFormData>({
    resolver: zodResolver(createSitePurchaseSchema),
    defaultValues: { notes: '' },
  });
  const createMutation = useCreatePurchase({ onSuccess: (response) => onSuccess(response.data) });

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        purchasingOrganizationId: data.purchasingOrganizationId,
        notes: data.notes.trim() || undefined,
      })}
    >
      <PurchasingOrganizationSelector
        name="purchasingOrganizationId"
        description="The purchasing organization that buys what the site needs"
        selectFirst
      />
      <TextArea name="notes" label="Notes" placeholder="Anything the buyers should know" />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Creating...">
          Create Purchase
        </Button>
      </DialogActions>
    </Form>
  );
};
