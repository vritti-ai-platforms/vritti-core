import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useCreatePriceExclusionGroup, useUpdatePriceExclusionGroup } from '@/hooks/organization/pricing';
import {
  type CreatePriceExclusionGroupFormData,
  createPriceExclusionGroupSchema,
  type PriceExclusionGroupData,
  type UpdatePriceExclusionGroupFormData,
  updatePriceExclusionGroupSchema,
} from '@/schemas/pricing';
import { PriceElementSelector } from '@/selectors/price-element';

interface DialogProps {
  onSuccess: () => void;
  onCancel: () => void;
}

export const AddPriceExclusionGroupDialog: React.FC<DialogProps> = ({ onSuccess, onCancel }) => {
  const form = useForm<CreatePriceExclusionGroupFormData>({
    resolver: zodResolver(createPriceExclusionGroupSchema),
    defaultValues: { code: '', name: '', priceElementIds: [] },
  });
  const createMutation = useCreatePriceExclusionGroup({ onSuccess });

  return (
    <Form form={form} mutation={createMutation} resetOnSuccess onCancel={onCancel}>
      <div className="space-y-4">
        <TextField name="name" label="Name" placeholder="e.g. Discounts" />
        <TextField name="code" label="Code" placeholder="e.g. discounts" />
        <PriceElementSelector name="priceElementIds" label="Price Elements" multiple />
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Add Exclusion Group
        </Button>
      </DialogActions>
    </Form>
  );
};

export const EditPriceExclusionGroupDialog: React.FC<DialogProps & { group: PriceExclusionGroupData }> = ({
  group,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<UpdatePriceExclusionGroupFormData>({
    resolver: zodResolver(updatePriceExclusionGroupSchema),
    defaultValues: {
      name: group.name,
      priceElementIds: group.elements.map((element) => element.priceElementId),
    },
  });
  const updateMutation = useUpdatePriceExclusionGroup({ onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: group.id, data })}
    >
      <div className="space-y-4">
        <TextField name="name" label="Name" placeholder="e.g. Discounts" />
        <PriceElementSelector name="priceElementIds" label="Price Elements" multiple />
      </div>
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
