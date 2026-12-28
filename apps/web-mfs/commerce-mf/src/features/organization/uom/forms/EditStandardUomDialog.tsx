import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useUpdateUom } from '@/hooks/organization/uom';
import { type UomData, type UpdateStandardUomFormData, updateStandardUomSchema } from '@/schemas/uom';
import { DECIMALS_FIELD } from './OwnUomFields';

interface EditStandardUomDialogProps {
  id: string;
  unit: UomData;
  onSuccess: () => void;
  onCancel: () => void;
}

// Changes how many decimals a unit of the standard list takes
export const EditStandardUomDialog: React.FC<EditStandardUomDialogProps> = ({ id, unit, onSuccess, onCancel }) => {
  const form = useForm<UpdateStandardUomFormData>({
    resolver: zodResolver(updateStandardUomSchema),
    defaultValues: { decimals: unit.decimals },
  });
  const updateMutation = useUpdateUom({ onSuccess });

  return (
    <Form form={form} mutation={updateMutation} onCancel={onCancel} transformSubmit={(data) => ({ id, data })}>
      {DECIMALS_FIELD}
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
