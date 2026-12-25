import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { Switch } from '@vritti/quantum-ui/Switch';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { useProperty, useUpdateProperty } from '@/hooks/organization/properties';
import {
  buildUpdatePropertySchema,
  type PropertyData,
  PropertyTypeValues,
  toUpdatePropertyPayload,
  type UpdatePropertyFormData,
} from '@/schemas/properties';

interface EditPropertyDialogProps {
  propertyId: string;
  onSuccess: () => void;
  onCancel: () => void;
}

// Returns the edit form's starting values: only the fields the property's type has
function toFormValues(property: PropertyData): UpdatePropertyFormData {
  const base = { name: property.name, description: property.description === null ? '' : property.description };
  if (property.type === PropertyTypeValues.NUMBER && property.decimalPlaces !== null) {
    return { ...base, decimalPlaces: property.decimalPlaces };
  }
  if (property.type === PropertyTypeValues.VALUE_LIST) return { ...base, isMultiValued: property.isMultiValued };
  if (property.type === PropertyTypeValues.BOOLEAN) {
    const labels = Object.fromEntries(
      property.values.map((value) => [value.booleanValue ? 'trueLabel' : 'falseLabel', value.value]),
    );
    return { ...base, ...labels };
  }
  return base;
}

export const EditPropertyDialog: React.FC<EditPropertyDialogProps> = ({ propertyId, onSuccess, onCancel }) => {
  const { data: property } = useProperty(propertyId);
  const schema = useMemo(() => buildUpdatePropertySchema(property.type), [property.type]);
  const form = useForm<UpdatePropertyFormData>({
    resolver: zodResolver(schema),
    defaultValues: toFormValues(property),
  });
  const updateMutation = useUpdateProperty({ onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: property.id, data: toUpdatePropertyPayload(data) })}
    >
      <TextField name="name" label="Name" placeholder="e.g. Weight" />
      <TextArea name="description" label="Description" />
      {property.type === PropertyTypeValues.NUMBER && (
        <TextField name="decimalPlaces" label="Decimal Places" type="number" placeholder="e.g. 2" />
      )}
      {property.type === PropertyTypeValues.VALUE_LIST && (
        <Switch
          name="isMultiValued"
          label="Several Values"
          description="An offering can hold more than one of the values at once"
        />
      )}
      {property.type === PropertyTypeValues.BOOLEAN && (
        <div className="grid grid-cols-2 gap-4">
          <TextField name="trueLabel" label="Label For Yes" placeholder="e.g. Vegetarian" />
          <TextField name="falseLabel" label="Label For No" placeholder="e.g. Non-vegetarian" />
        </div>
      )}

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
