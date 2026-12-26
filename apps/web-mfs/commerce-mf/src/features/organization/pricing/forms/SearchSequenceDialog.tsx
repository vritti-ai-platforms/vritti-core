import { Button } from '@vritti/quantum-ui/Button';
import { Checkbox } from '@vritti/quantum-ui/Checkbox';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { Select } from '@vritti/quantum-ui/Select';
import { SortableDragHandle, SortableItem, SortableList } from '@vritti/quantum-ui/Sortable';
import { TextField } from '@vritti/quantum-ui/TextField';
import { Typography } from '@vritti/quantum-ui/Typography';
import { zodResolver } from '@vritti/quantum-ui/zod';
import { Plus, Trash2 } from 'lucide-react';
import type React from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { useCreatePriceSearchSequence, useUpdatePriceSearchSequence } from '@/hooks/organization/pricing';
import {
  type CreatePriceSearchSequenceFormData,
  createPriceSearchSequenceSchema,
  NO_KEY_FIELDS_LABEL,
  PriceKeyFieldValues,
  type PriceSearchSequenceData,
  priceKeyFieldOptions,
  type UpdatePriceSearchSequenceFormData,
  updatePriceSearchSequenceSchema,
} from '@/schemas/pricing';

interface DialogProps {
  onSuccess: () => void;
  onCancel: () => void;
}

// A new step looks for a record on the item and ends the search when it finds one
const FIRST_STEP = { keyFields: [PriceKeyFieldValues.ITEM], isExclusive: true };

export const AddSearchSequenceDialog: React.FC<DialogProps> = ({ onSuccess, onCancel }) => {
  const form = useForm<CreatePriceSearchSequenceFormData>({
    resolver: zodResolver(createPriceSearchSequenceSchema),
    defaultValues: { code: '', name: '', steps: [FIRST_STEP] },
  });
  const createMutation = useCreatePriceSearchSequence({ onSuccess });
  const steps = useFieldArray({ control: form.control, name: 'steps' });

  // Reorders the step rows by drag, keeping each row's live values
  const handleReorder = (reordered: typeof steps.fields) => {
    const values = form.getValues('steps');
    const order = steps.fields.map((field) => field.id);
    steps.replace(reordered.map((item) => values[order.indexOf(item.id)]));
  };

  return (
    <Form form={form} mutation={createMutation} resetOnSuccess onCancel={onCancel}>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
        <TextField name="name" label="Name" placeholder="e.g. Item, then category" />
        <TextField name="code" label="Code" placeholder="e.g. item-then-category" />
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Typography variant="body2" className="font-medium">
              Where to look, first to last
            </Typography>
            <Button type="button" variant="outline" size="sm" onClick={() => steps.append(FIRST_STEP)}>
              <Plus className="mr-1 size-3" />
              Add Step
            </Button>
          </div>
          <div className="flex items-center gap-1.5 border border-transparent px-2 text-xs font-medium text-muted-foreground">
            <div className="w-4" />
            <div className="flex-1">Record Keyed By</div>
            <div className="w-44 shrink-0">When Found</div>
            <div className="w-8" />
          </div>
          <SortableList items={steps.fields} onReorder={handleReorder} className="space-y-2">
            {steps.fields.map((field, index) => (
              <SortableItem key={field.id} id={field.id} className="rounded-lg border p-2">
                <div className="flex items-start gap-1.5">
                  <div className="flex h-9 w-4 items-center justify-center">
                    <SortableDragHandle />
                  </div>
                  <div className="min-w-0 flex-1">
                    <Select
                      name={`steps.${index}.keyFields`}
                      placeholder={NO_KEY_FIELDS_LABEL}
                      options={priceKeyFieldOptions}
                      multiple
                    />
                  </div>
                  <div className="flex h-9 w-44 shrink-0 items-center">
                    <Checkbox name={`steps.${index}.isExclusive`} label="Stop searching" />
                  </div>
                  <div className="flex h-9 items-center">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="text-destructive-ink hover:bg-destructive/10 hover:text-destructive-ink"
                      onClick={() => steps.remove(index)}
                      disabled={steps.fields.length <= 1}
                      disabledTip="A search sequence needs at least one step"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
              </SortableItem>
            ))}
          </SortableList>
        </div>
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Add Search Sequence
        </Button>
      </DialogActions>
    </Form>
  );
};

export const EditSearchSequenceDialog: React.FC<DialogProps & { sequence: PriceSearchSequenceData }> = ({
  sequence,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<UpdatePriceSearchSequenceFormData>({
    resolver: zodResolver(updatePriceSearchSequenceSchema),
    defaultValues: { name: sequence.name, steps: sequence.steps },
  });
  const updateMutation = useUpdatePriceSearchSequence({ onSuccess });
  const steps = useFieldArray({ control: form.control, name: 'steps' });

  // Reorders the step rows by drag, keeping each row's live values
  const handleReorder = (reordered: typeof steps.fields) => {
    const values = form.getValues('steps');
    const order = steps.fields.map((field) => field.id);
    steps.replace(reordered.map((item) => values[order.indexOf(item.id)]));
  };

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: sequence.id, data })}
    >
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
        <TextField name="name" label="Name" placeholder="e.g. Item, then category" />
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Typography variant="body2" className="font-medium">
              Where to look, first to last
            </Typography>
            <Button type="button" variant="outline" size="sm" onClick={() => steps.append(FIRST_STEP)}>
              <Plus className="mr-1 size-3" />
              Add Step
            </Button>
          </div>
          <div className="flex items-center gap-1.5 border border-transparent px-2 text-xs font-medium text-muted-foreground">
            <div className="w-4" />
            <div className="flex-1">Record Keyed By</div>
            <div className="w-44 shrink-0">When Found</div>
            <div className="w-8" />
          </div>
          <SortableList items={steps.fields} onReorder={handleReorder} className="space-y-2">
            {steps.fields.map((field, index) => (
              <SortableItem key={field.id} id={field.id} className="rounded-lg border p-2">
                <div className="flex items-start gap-1.5">
                  <div className="flex h-9 w-4 items-center justify-center">
                    <SortableDragHandle />
                  </div>
                  <div className="min-w-0 flex-1">
                    <Select
                      name={`steps.${index}.keyFields`}
                      placeholder={NO_KEY_FIELDS_LABEL}
                      options={priceKeyFieldOptions}
                      multiple
                    />
                  </div>
                  <div className="flex h-9 w-44 shrink-0 items-center">
                    <Checkbox name={`steps.${index}.isExclusive`} label="Stop searching" />
                  </div>
                  <div className="flex h-9 items-center">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="text-destructive-ink hover:bg-destructive/10 hover:text-destructive-ink"
                      onClick={() => steps.remove(index)}
                      disabled={steps.fields.length <= 1}
                      disabledTip="A search sequence needs at least one step"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
              </SortableItem>
            ))}
          </SortableList>
        </div>
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save
        </Button>
      </DialogActions>
    </Form>
  );
};
