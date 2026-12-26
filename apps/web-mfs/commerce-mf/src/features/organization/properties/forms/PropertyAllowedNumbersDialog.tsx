import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { Switch } from '@vritti/quantum-ui/Switch';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import { Plus, Trash2 } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { useProperty, useSetPropertyAllowedNumbers } from '@/hooks/organization/properties';
import { type AllowedNumbersFormData, buildAllowedNumbersSchema } from '@/schemas/properties';
import { UomSelector } from '@/selectors/uom';

interface PropertyAllowedNumbersDialogProps {
  propertyId: string;
  onSuccess: () => void;
  onCancel: () => void;
}

// Edits the numbers a number property offers to pick from, and whether other numbers may be entered
export const PropertyAllowedNumbersDialog: React.FC<PropertyAllowedNumbersDialogProps> = ({
  propertyId,
  onSuccess,
  onCancel,
}) => {
  const { data: property } = useProperty(propertyId);
  const { uomDimensionId } = property;
  const schema = useMemo(() => buildAllowedNumbersSchema(uomDimensionId), [uomDimensionId]);
  const form = useForm<AllowedNumbersFormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      onlyThese: !property.allowsOtherValues,
      numbers: property.allowedNumbers.map((entry) => ({
        number: entry.number,
        ...(entry.uomId !== null && { uomId: entry.uomId }),
      })),
    },
  });
  const setMutation = useSetPropertyAllowedNumbers({ onSuccess });
  const numberFields = useFieldArray({ control: form.control, name: 'numbers', keyName: '_key' });

  return (
    <Form
      form={form}
      mutation={setMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        propertyId: property.id,
        allowsOtherValues: !data.onlyThese,
        numbers: data.numbers,
      })}
    >
      <div className="flex flex-col gap-2">
        {numberFields.fields.map((field, index) => (
          <div key={field._key} className="flex items-start gap-2">
            <TextField name={`numbers.${index}.number`} label={property.name} placeholder="e.g. 250" />
            {uomDimensionId !== null && (
              <UomSelector name={`numbers.${index}.uomId`} label="Unit" dimensionId={uomDimensionId} />
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="mt-6 text-muted-foreground"
              aria-label="Remove number"
              onClick={() => numberFields.remove(index)}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="self-start"
          startAdornment={<Plus className="size-4" />}
          onClick={() => numberFields.append({ number: '' })}
        >
          Add Number
        </Button>
      </div>

      <Switch
        name="onlyThese"
        label="Only These Numbers"
        description="Offerings pick from this list and cannot enter another number"
      />

      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save Numbers
        </Button>
      </DialogActions>
    </Form>
  );
};
