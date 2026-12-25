import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { Select } from '@vritti/quantum-ui/Select';
import { Switch } from '@vritti/quantum-ui/Switch';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useCreateProperty } from '@/hooks/organization/properties';
import { toCode } from '@/schemas/offerings';
import {
  type CreatePropertyFormData,
  type CreatePropertyFormInput,
  createPropertySchema,
  PROPERTY_TYPE_OPTIONS,
  PropertyTypeValues,
  toCreatePropertyPayload,
  UomDimensionPickerModeValues,
} from '@/schemas/properties';
import { UomDimensionSelector } from '@/selectors/uom-dimension';

interface AddPropertyDialogProps {
  onSuccess: () => void;
  onCancel: () => void;
}

export const AddPropertyDialog: React.FC<AddPropertyDialogProps> = ({ onSuccess, onCancel }) => {
  const form = useForm<CreatePropertyFormInput, unknown, CreatePropertyFormData>({
    resolver: zodResolver(createPropertySchema),
    defaultValues: {
      type: PropertyTypeValues.VALUE_LIST,
      code: '',
      name: '',
      description: '',
      isMultiValued: false,
      decimalPlaces: 0,
      trueLabel: 'Yes',
      falseLabel: 'No',
    },
  });
  const type = useWatch({ control: form.control, name: 'type' });
  const createMutation = useCreateProperty({ onSuccess });

  const deriveCode = (name: string) => {
    if (!form.getFieldState('code').isDirty) form.setValue('code', toCode(name));
  };

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={toCreatePropertyPayload}
    >
      <FormSection title="Details" contentClassName="block">
        <div className="grid grid-cols-2 gap-4">
          <TextField
            name="name"
            label="Name"
            placeholder="e.g. Weight"
            onChange={(event: React.ChangeEvent<HTMLInputElement>) => deriveCode(event.target.value)}
          />
          <TextField name="code" label="Code" placeholder="e.g. weight" description="It can't be changed later." />
        </div>
        <div className="mt-4">
          <TextArea name="description" label="Description" />
        </div>
      </FormSection>

      <FormSection title="Kind Of Value" contentClassName="block">
        <div className="flex flex-col gap-4">
          <Select
            name="type"
            label="Type"
            placeholder="Select type"
            options={PROPERTY_TYPE_OPTIONS}
            description="It can't be changed later."
          />
          {type === PropertyTypeValues.VALUE_LIST && (
            <Switch
              name="isMultiValued"
              label="Several Values"
              description="An offering can hold more than one of the values at once"
            />
          )}
          {type === PropertyTypeValues.NUMBER && (
            <div className="grid grid-cols-2 gap-4">
              <UomDimensionSelector
                name="uomDimensionId"
                mode={UomDimensionPickerModeValues.PHYSICAL}
                clearable
                description="Each value then takes a unit of this group. Leave empty for a plain number."
              />
              <TextField name="decimalPlaces" label="Decimal Places" type="number" placeholder="e.g. 2" />
            </div>
          )}
          {type === PropertyTypeValues.BOOLEAN && (
            <div className="grid grid-cols-2 gap-4">
              <TextField name="trueLabel" label="Label For Yes" placeholder="e.g. Vegetarian" />
              <TextField name="falseLabel" label="Label For No" placeholder="e.g. Non-vegetarian" />
            </div>
          )}
        </div>
      </FormSection>

      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Creating...">
          Add Property
        </Button>
      </DialogActions>
    </Form>
  );
};
