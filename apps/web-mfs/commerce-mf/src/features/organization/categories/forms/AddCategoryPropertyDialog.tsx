import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useAddCategoryProperty } from '@/hooks/organization/categories';
import { type AddCategoryPropertyFormData, addCategoryPropertySchema } from '@/schemas/categories';
import { PropertySelector } from '@/selectors/property';

interface AddCategoryPropertyDialogProps {
  categoryId: string;
  excludeIds: string[];
  onSuccess: () => void;
  onCancel: () => void;
}

export const AddCategoryPropertyDialog: React.FC<AddCategoryPropertyDialogProps> = ({
  categoryId,
  excludeIds,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<AddCategoryPropertyFormData>({ resolver: zodResolver(addCategoryPropertySchema) });
  const addMutation = useAddCategoryProperty({ onSuccess });

  return (
    <Form
      form={form}
      mutation={addMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({ categoryId, propertyId: data.propertyId })}
    >
      <PropertySelector name="propertyId" excludeIds={excludeIds} />

      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add Property
        </Button>
      </DialogActions>
    </Form>
  );
};
