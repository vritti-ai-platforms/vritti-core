import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useCreateUomMeasure } from '@/hooks/organization/uom-measures';
import { type CreateUomMeasureFormData, createUomMeasureSchema } from '@/schemas/uom-measures';
import { DECIMALS_FIELD, symbolFields } from './OwnUomFields';

interface AddUomMeasureDialogProps {
  onSuccess: (key: string) => void;
  onCancel: () => void;
}

// Adds a measure of the organization's own, with the unit its others are sized in
export const AddUomMeasureDialog: React.FC<AddUomMeasureDialogProps> = ({ onSuccess, onCancel }) => {
  const form = useForm<CreateUomMeasureFormData>({
    resolver: zodResolver(createUomMeasureSchema),
    defaultValues: { name: '', unitName: '', symbol: '', unCode: '', decimals: 0 },
  });
  const mutation = useCreateUomMeasure({ onSuccess: (response) => onSuccess(response.data.key) });

  return (
    <Form
      form={form}
      mutation={mutation}
      onCancel={onCancel}
      resetOnSuccess
      transformSubmit={({ name, unitName, symbol, unCode, decimals }) => ({
        name,
        mainUnit: { name: unitName, symbol, decimals, ...(unCode && { unCode }) },
      })}
    >
      <TextField name="name" label="Name" placeholder="e.g. Hardness" />
      <FormSection title="Main Unit" description="Other units of this measure are sized in it.">
        <TextField name="unitName" label="Unit Name" placeholder="e.g. Shore" />
        {symbolFields('Sh')}
        {DECIMALS_FIELD}
      </FormSection>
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
