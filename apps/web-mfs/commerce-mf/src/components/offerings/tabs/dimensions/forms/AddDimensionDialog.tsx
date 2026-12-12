import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { type CreateDimensionFormData, createDimensionSchema, toCode } from '@/schemas/offerings';
import type { UseCreateOfferingDimension } from '../../../types';

interface AddDimensionDialogProps {
  useCreate: UseCreateOfferingDimension;
  offeringId: string;
  onSuccess: () => void;
  onCancel: () => void;
}

export const AddDimensionDialog: React.FC<AddDimensionDialogProps> = ({
  useCreate,
  offeringId,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<CreateDimensionFormData>({
    resolver: zodResolver(createDimensionSchema),
    defaultValues: { code: '', name: '', description: '' },
  });

  // The code prefixes a Code segment, so derive it from the name until it is edited by hand
  const deriveCode = (name: string) => {
    if (!form.getFieldState('code').isDirty) form.setValue('code', toCode(name));
  };

  const createMutation = useCreate({ onSuccess });

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({ offeringId, code: data.code, name: data.name, description: data.description })}
    >
      <div className="flex flex-col gap-4">
        <TextField
          name="name"
          label="Name"
          placeholder="e.g. Size"
          onChange={(event: React.ChangeEvent<HTMLInputElement>) => deriveCode(event.target.value)}
        />
        <TextField
          name="code"
          label="Code"
          description="Becomes a segment of every Code on this offering. Fixed once variants exist."
        />
        <TextField name="description" label="Description" placeholder="e.g. Pack sizes offered on this line" />
      </div>

      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add Dimension
        </Button>
      </DialogActions>
    </Form>
  );
};
