import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useCreatePurchasingGroup } from '@/hooks/organization/purchasing-groups';
import {
  DEFAULT_PURCHASING_GROUP_FORM,
  type PurchasingGroupFormData,
  purchasingGroupFormSchema,
  toPurchasingGroupPayload,
} from '@/schemas/purchasing-groups';
import { purchasingGroupSections } from './PurchasingGroupFields';

interface AddPurchasingGroupDialogProps {
  onSuccess: () => void;
  onCancel: () => void;
}

export const AddPurchasingGroupDialog: React.FC<AddPurchasingGroupDialogProps> = ({ onSuccess, onCancel }) => {
  const form = useForm<PurchasingGroupFormData>({
    resolver: zodResolver(purchasingGroupFormSchema),
    defaultValues: DEFAULT_PURCHASING_GROUP_FORM,
  });

  const createMutation = useCreatePurchasingGroup({ onSuccess });

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={toPurchasingGroupPayload}
    >
      {purchasingGroupSections()}
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Creating...">
          Add Purchasing Group
        </Button>
      </DialogActions>
    </Form>
  );
};
