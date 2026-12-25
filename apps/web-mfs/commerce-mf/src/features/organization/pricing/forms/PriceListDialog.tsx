import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useCreatePriceList, useUpdatePriceList } from '@/hooks/organization/pricing';
import {
  type CreatePriceListFormData,
  createPriceListSchema,
  type PriceListData,
  type UpdatePriceListFormData,
  updatePriceListSchema,
} from '@/schemas/pricing';

interface DialogProps {
  onSuccess: () => void;
  onCancel: () => void;
}

export const AddPriceListDialog: React.FC<DialogProps> = ({ onSuccess, onCancel }) => {
  const form = useForm<CreatePriceListFormData>({
    resolver: zodResolver(createPriceListSchema),
    defaultValues: { code: '', name: '' },
  });
  const createMutation = useCreatePriceList({ onSuccess });

  return (
    <Form form={form} mutation={createMutation} resetOnSuccess onCancel={onCancel}>
      <div className="space-y-4">
        <TextField name="name" label="Name" placeholder="e.g. City outlets" />
        <TextField name="code" label="Code" placeholder="e.g. city-outlets" />
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Add Price List
        </Button>
      </DialogActions>
    </Form>
  );
};

export const EditPriceListDialog: React.FC<DialogProps & { priceList: PriceListData }> = ({
  priceList,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<UpdatePriceListFormData>({
    resolver: zodResolver(updatePriceListSchema),
    defaultValues: { name: priceList.name },
  });
  const updateMutation = useUpdatePriceList({ onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: priceList.id, data })}
    >
      <div className="space-y-4">
        <TextField name="name" label="Name" placeholder="e.g. City outlets" />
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
