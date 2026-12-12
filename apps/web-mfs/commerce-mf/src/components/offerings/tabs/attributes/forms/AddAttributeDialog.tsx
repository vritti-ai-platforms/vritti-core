import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { type CreateAttributeFormData, createAttributeSchema, toCode } from '@/schemas/offerings';
import type { UseCreateOfferingAttribute } from '../../../types';

interface AddAttributeDialogProps {
  useCreate: UseCreateOfferingAttribute;
  offeringId: string;
  onSuccess: () => void;
  onCancel: () => void;
}

export const AddAttributeDialog: React.FC<AddAttributeDialogProps> = ({
  useCreate,
  offeringId,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<CreateAttributeFormData>({
    resolver: zodResolver(createAttributeSchema),
    defaultValues: { code: '', name: '', description: '' },
  });

  // The code is what a storefront filters by, so derive it from the name until it is edited by hand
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
          placeholder="e.g. Dietary"
          onChange={(event: React.ChangeEvent<HTMLInputElement>) => deriveCode(event.target.value)}
        />
        <TextField
          name="code"
          label="Code"
          description="What a storefront filters by. Fixed once the attribute exists."
        />
        <TextField name="description" label="Description" placeholder="e.g. Nutritional claims this product carries" />
      </div>

      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add Attribute
        </Button>
      </DialogActions>
    </Form>
  );
};
