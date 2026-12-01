import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useUpdatePurchasingGroup } from '@/hooks/organization/purchasing-groups';
import {
  type PurchasingGroupData,
  type PurchasingGroupFormData,
  purchasingGroupFormSchema,
  toPurchasingGroupForm,
  toPurchasingGroupPayload,
} from '@/schemas/purchasing-groups';
import { purchasingGroupSections } from './PurchasingGroupFields';

interface EditPurchasingGroupDialogProps {
  purchasingGroup: PurchasingGroupData;
  onSuccess: () => void;
  onCancel: () => void;
}

export const EditPurchasingGroupDialog: React.FC<EditPurchasingGroupDialogProps> = ({
  purchasingGroup,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<PurchasingGroupFormData>({
    resolver: zodResolver(purchasingGroupFormSchema),
    defaultValues: toPurchasingGroupForm(purchasingGroup),
  });

  const updateMutation = useUpdatePurchasingGroup({ onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: purchasingGroup.id, data: toPurchasingGroupPayload(data) })}
    >
      {purchasingGroupSections()}
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save Changes
        </Button>
      </DialogActions>
    </Form>
  );
};
