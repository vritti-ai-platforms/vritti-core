import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { Select } from '@vritti/quantum-ui/Select';
import { Switch } from '@vritti/quantum-ui/Switch';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { TextField } from '@vritti/quantum-ui/TextField';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useCreateUomDimension } from '@/hooks/organization/uom-dimensions';
import {
  type CreateUomDimensionFormData,
  createUomDimensionResolver,
  measurePayload,
  UOM_MEASURE_BASE_LABEL,
  uomMeasureOptions,
} from '@/schemas/uom-dimensions';

interface AddUomDimensionDialogProps {
  onSuccess: () => void;
  onCancel: () => void;
}

export const AddUomDimensionDialog: React.FC<AddUomDimensionDialogProps> = ({ onSuccess, onCancel }) => {
  const form = useForm<CreateUomDimensionFormData>({
    resolver: createUomDimensionResolver,
    defaultValues: { code: '', name: '', description: '', isPhysical: false, measureBaseSize: null },
  });
  const [isPhysical, measure] = useWatch({ control: form.control, name: ['isPhysical', 'measure'] });

  const createMutation = useCreateUomDimension({ onSuccess });

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        code: data.code,
        name: data.name,
        description: data.description,
        isPhysical: data.isPhysical,
        ...measurePayload(data),
      })}
    >
      <TextField name="code" label="Code" placeholder="e.g. weight" />
      <TextField name="name" label="Name" placeholder="e.g. Weight" />
      <TextArea name="description" label="Description" />
      <Switch name="isPhysical" label="Physical measure" description="One base unit, e.g. kg for weight" />
      <Select
        name="measure"
        label="Measures"
        placeholder="Neither weight nor volume"
        options={uomMeasureOptions}
        clearable
        disabled={!isPhysical}
        disabledTip="Only a physical measure can hold the weights or the volumes"
      />
      {isPhysical && measure ? (
        <TextField
          name="measureBaseSize"
          label={`${UOM_MEASURE_BASE_LABEL[measure]} in One Base Unit`}
          type="number"
          placeholder="e.g. 1000"
          positive
        />
      ) : null}
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Creating...">
          Add Dimension
        </Button>
      </DialogActions>
    </Form>
  );
};
