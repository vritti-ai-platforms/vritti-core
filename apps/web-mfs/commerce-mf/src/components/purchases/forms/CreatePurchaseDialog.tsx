import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { RadioGroup } from '@vritti/quantum-ui/RadioGroup';
import { Switch } from '@vritti/quantum-ui/Switch';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import {
  type CreatedPurchase,
  type CreatePurchaseFormData,
  createPurchaseSchema,
  PURCHASE_RAISED_FOR_OPTIONS,
  PurchaseRaisedForValues,
} from '@/schemas/purchases';
import { SiteSelector } from '@/selectors/site';
import type { ProcessingPurchasesBinding } from '../bindings';

interface CreatePurchaseDialogProps {
  binding: ProcessingPurchasesBinding;
  onSuccess: (purchase: CreatedPurchase) => void;
  onCancel: () => void;
}

// Creates a purchase — its items are added next and suppliers chosen when sourcing — or hands one to a site as that
// site's draft, which the site fills and submits for approval
export const CreatePurchaseDialog: React.FC<CreatePurchaseDialogProps> = ({ binding, onSuccess, onCancel }) => {
  const form = useForm<CreatePurchaseFormData>({
    resolver: zodResolver(createPurchaseSchema),
    defaultValues: { notes: '', quotationsRequired: false, minQuotations: 1 },
  });
  const createMutation = binding.processing.useCreate({ onSuccess: (response) => onSuccess(response.data) });
  const quotationsRequired = useWatch({ control: form.control, name: 'quotationsRequired' });
  const raisedFor = useWatch({ control: form.control, name: 'raisedFor' });

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        notes: data.notes.trim() || undefined,
        quotationsRequired: data.quotationsRequired,
        minQuotations: data.quotationsRequired ? data.minQuotations : undefined,
        siteId: data.raisedFor === PurchaseRaisedForValues.SITE ? data.siteId : undefined,
      })}
    >
      <RadioGroup name="raisedFor" label="Purchase for" options={PURCHASE_RAISED_FOR_OPTIONS} />
      {raisedFor === PurchaseRaisedForValues.SITE && <SiteSelector name="siteId" label="Site" />}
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
