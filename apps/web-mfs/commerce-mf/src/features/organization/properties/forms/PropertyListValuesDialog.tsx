import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { SortableDragHandle, SortableItem, SortableList } from '@vritti/quantum-ui/Sortable';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import { Plus, Trash2 } from 'lucide-react';
import type React from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { useProperty, useUpsertPropertyValues } from '@/hooks/organization/properties';
import { toCode } from '@/schemas/offerings';
import { type PropertyValuesFormData, propertyValuesSchema } from '@/schemas/properties';

interface PropertyListValuesDialogProps {
  propertyId: string;
  onSuccess: () => void;
  onCancel: () => void;
}

// Edits a value list property's values: their names, codes and order
export const PropertyListValuesDialog: React.FC<PropertyListValuesDialogProps> = ({
  propertyId,
  onSuccess,
  onCancel,
}) => {
  const { data: property } = useProperty(propertyId);
  const form = useForm<PropertyValuesFormData>({
    resolver: zodResolver(propertyValuesSchema),
    defaultValues: {
      values: property.values.map((value) => ({ id: value.id, code: value.code, value: value.value })),
    },
  });
  const upsertMutation = useUpsertPropertyValues({ onSuccess });
  const valueFields = useFieldArray({ control: form.control, name: 'values', keyName: '_key' });
  const usedIds = new Set(property.values.filter((value) => !value.canDelete).map((value) => value.id));
  const sortableItems = valueFields.fields.map((field) => ({ ...field, id: field._key }));

  // Reorders the value rows by drag, keeping what is typed in each
  const handleReorder = (reordered: typeof sortableItems) => {
    const values = form.getValues('values');
    const order = sortableItems.map((item) => item.id);
    valueFields.replace(reordered.map((item) => values[order.indexOf(item.id)]));
  };

  const deriveCode = (index: number, name: string) => {
    if (!form.getFieldState(`values.${index}.code`).isDirty) form.setValue(`values.${index}.code`, toCode(name));
  };

  return (
    <Form
      form={form}
      mutation={upsertMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ propertyId: property.id, values: data.values })}
    >
      <SortableList items={sortableItems} onReorder={handleReorder} className="space-y-2">
        {valueFields.fields.map((field, index) => {
          const isUsed = field.id !== undefined && usedIds.has(field.id);
          return (
            <SortableItem key={field._key} id={field._key}>
              <div className="flex items-start gap-2">
                <SortableDragHandle />
                <TextField
                  name={`values.${index}.value`}
                  placeholder="e.g. Royal Canin"
                  onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
                    if (!isUsed) deriveCode(index, event.target.value);
                  }}
                />
                <TextField name={`values.${index}.code`} placeholder="e.g. royal-canin" disabled={isUsed} />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground"
                  aria-label="Remove value"
                  disabled={isUsed}
                  disabledTip="Offerings use this value. Take it off them first."
                  onClick={() => valueFields.remove(index)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </SortableItem>
          );
        })}
      </SortableList>

      <Button
        type="button"
        variant="outline"
        size="sm"
        className="self-start"
        startAdornment={<Plus className="size-4" />}
        onClick={() => valueFields.append({ code: '', value: '' })}
      >
        Add Value
      </Button>

      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save Values
        </Button>
      </DialogActions>
    </Form>
  );
};
