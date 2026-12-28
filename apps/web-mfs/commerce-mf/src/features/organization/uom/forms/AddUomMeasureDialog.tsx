import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useCreateUomMeasure } from '@/hooks/organization/uom-measures';
import { type UomMeasureFormData, uomMeasureSchema } from '@/schemas/uom-measures';

interface AddUomMeasureDialogProps {
  onSuccess: () => void;
  onCancel: () => void;
}

// Adds a measure of the organization's own, whose first unit is added next
export const AddUomMeasureDialog: React.FC<AddUomMeasureDialogProps> = ({ onSuccess, onCancel }) => {
  const form = useForm<UomMeasureFormData>({
    resolver: zodResolver(uomMeasureSchema),
    defaultValues: { name: '' },
  });
  const mutation = useCreateUomMeasure({ onSuccess });

  return (
    <Form form={form} mutation={mutation} onCancel={onCancel} resetOnSuccess>
      <TextField name="name" label="Name" placeholder="e.g. Hardness" />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add Measure
        </Button>
      </DialogActions>
    </Form>
  );
};
