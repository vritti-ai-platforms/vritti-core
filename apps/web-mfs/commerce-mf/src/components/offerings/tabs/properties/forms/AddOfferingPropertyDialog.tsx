import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { type AddOfferingPropertyFormData, addOfferingPropertySchema } from '@/schemas/offerings';
import { PropertySelector } from '@/selectors/property';
import type { UseAddOfferingProperty } from '../../../types';

interface AddOfferingPropertyDialogProps {
  offeringId: string;
  excludeIds: string[];
  useAdd: UseAddOfferingProperty;
  onSuccess: () => void;
  onCancel: () => void;
}

export const AddOfferingPropertyDialog: React.FC<AddOfferingPropertyDialogProps> = ({
  offeringId,
  excludeIds,
  useAdd,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<AddOfferingPropertyFormData>({ resolver: zodResolver(addOfferingPropertySchema) });
  const addMutation = useAdd({ onSuccess });

  return (
    <Form
      form={form}
      mutation={addMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({ offeringId, propertyId: data.propertyId })}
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
