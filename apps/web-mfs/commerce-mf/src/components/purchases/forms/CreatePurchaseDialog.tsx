import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { Switch } from '@vritti/quantum-ui/Switch';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import type { CreatedPurchase } from '@/schemas/purchases';
import { type CreatePurchaseFormData, createPurchaseSchema } from '@/schemas/purchases';
import { PurchasingGroupSelector } from '@/selectors/purchasing-group';
import type { PurchasesBinding } from '../bindings';

interface CreatePurchaseDialogProps {
  binding: PurchasesBinding;
  onSuccess: (purchase: CreatedPurchase) => void;
  onCancel: () => void;
}

// Creates a purchase — its items are added next and suppliers chosen when sourcing
export const CreatePurchaseDialog: React.FC<CreatePurchaseDialogProps> = ({ binding, onSuccess, onCancel }) => {
  const form = useForm<CreatePurchaseFormData>({
    resolver: zodResolver(createPurchaseSchema),
    defaultValues: { notes: '', quotationsRequired: false, minQuotations: 1 },
  });
  const createMutation = binding.useCreate({ onSuccess: (response) => onSuccess(response.data) });
  const quotationsRequired = useWatch({ control: form.control, name: 'quotationsRequired' });

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        purchasingGroupId: data.purchasingGroupId ?? null,
        notes: data.notes.trim() || undefined,
        quotationsRequired: data.quotationsRequired,
        minQuotations: data.quotationsRequired ? data.minQuotations : undefined,
      })}
    >
      <PurchasingGroupSelector
        name="purchasingGroupId"
        label="Purchasing Group"
        clearable
        description="The desk that owns the purchase; its items default to their site item's group, else this one"
      />
      <Switch
        name="quotationsRequired"
        label="Request quotations"
        description="Ask suppliers for their prices before choosing who to buy from; orders then use the prices they quote"
      />
      {quotationsRequired && (
        <TextField
          name="minQuotations"
          label="Quotations needed"
          type="number"
          integer
          positive
          nonZero
          description="How many suppliers must send a quotation before you choose suppliers"
        />
      )}
      <TextArea name="notes" label="Notes" placeholder="Anything others working on this purchase should know" />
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
