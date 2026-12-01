import type { UseMutationResult } from '@tanstack/react-query';
import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type { AxiosError } from 'axios';
import { useForm } from 'react-hook-form';
import {
  type SetPurchasingGroupFormData,
  type SetPurchasingGroupPayload,
  setPurchasingGroupSchema,
} from '@/schemas/purchasing-groups';
import { PurchasingGroupSelector } from '@/selectors/purchasing-group';

interface SetPurchasingGroupFormProps<TVariables> {
  // The group set today; clearing it sends null, which leaves the items without a group
  purchasingGroupId: string | null;
  mutation: UseMutationResult<SuccessResponse, AxiosError, TVariables>;
  toVariables: (data: SetPurchasingGroupPayload) => TVariables;
  onCancel: () => void;
}

// Picks the purchasing group responsible for one or more items at a site, or clears the one set
export const SetPurchasingGroupForm = <TVariables,>({
  purchasingGroupId,
  mutation,
  toVariables,
  onCancel,
}: SetPurchasingGroupFormProps<TVariables>) => {
  const form = useForm<SetPurchasingGroupFormData>({
    resolver: zodResolver(setPurchasingGroupSchema),
    defaultValues: { purchasingGroupId: purchasingGroupId ?? undefined },
  });

  return (
    <Form form={form} mutation={mutation} onCancel={onCancel} transformSubmit={toVariables}>
      <PurchasingGroupSelector
        name="purchasingGroupId"
        clearable
        description="Only active groups can be picked. Clear it to leave no group."
      />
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
