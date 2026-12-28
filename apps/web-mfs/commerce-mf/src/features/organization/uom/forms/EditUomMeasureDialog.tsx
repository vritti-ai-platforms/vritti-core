import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useUpdateUomMeasure } from '@/hooks/organization/uom-measures';
import { type UomMeasureFormData, uomMeasureSchema } from '@/schemas/uom-measures';

interface EditUomMeasureDialogProps {
  id: string;
  name: string;
  onSuccess: () => void;
  onCancel: () => void;
}

// Renames a measure of the organization's own
export const EditUomMeasureDialog: React.FC<EditUomMeasureDialogProps> = ({ id, name, onSuccess, onCancel }) => {
  const form = useForm<UomMeasureFormData>({
    resolver: zodResolver(uomMeasureSchema),
    defaultValues: { name },
  });
  const mutation = useUpdateUomMeasure({ onSuccess });

  return (
    <Form form={form} mutation={mutation} onCancel={onCancel} transformSubmit={(data) => ({ id, data })}>
      <TextField name="name" label="Name" placeholder="e.g. Hardness" />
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
