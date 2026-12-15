import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useCreateStockTransfer } from '@/hooks/site/stock-transfers';
import {
  type CreatedStockTransfer,
  type CreateStockTransferFormData,
  createStockTransferSchema,
} from '@/schemas/stock-transfers';
import { PurchasingOrganizationSelector } from '@/selectors/purchasing-organization';
import { SiteSupplierSelector } from '@/selectors/site-supplier';

interface CreateStockTransferDialogProps {
  onSuccess: (transfer: CreatedStockTransfer) => void;
  onCancel: () => void;
}

// Creates a draft transfer asking one of our other sites — an internal supplier of the purchasing org serving this
// site — for stock; its items are added next
export const CreateStockTransferDialog: React.FC<CreateStockTransferDialogProps> = ({ onSuccess, onCancel }) => {
  const form = useForm<CreateStockTransferFormData>({
    resolver: zodResolver(createStockTransferSchema),
    defaultValues: { notes: '' },
  });
  const purchasingOrganizationId = useWatch({ control: form.control, name: 'purchasingOrganizationId' });
  const createMutation = useCreateStockTransfer({ onSuccess: (response) => onSuccess(response.data) });

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        supplierId: data.supplierId,
        purchasingOrganizationId: data.purchasingOrganizationId,
        notes: data.notes.trim() || undefined,
      })}
    >
      <PurchasingOrganizationSelector
        name="purchasingOrganizationId"
        description="The purchasing organization serving this site that the transfer is made under"
        selectFirst
        onOptionSelect={() => form.resetField('supplierId')}
      />
      <SiteSupplierSelector
        key={purchasingOrganizationId}
        name="supplierId"
        label="Supplying Site"
        placeholder="Select the site to ask"
        purchasingOrganizationId={purchasingOrganizationId}
        internalOnly
        disabled={!purchasingOrganizationId}
      />
      <TextArea name="notes" label="Notes" placeholder="Anything the supplying site should know" />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Creating...">
          Create Transfer
        </Button>
      </DialogActions>
    </Form>
  );
};
