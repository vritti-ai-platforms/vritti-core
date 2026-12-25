import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { Typography } from '@vritti/quantum-ui/Typography';
import { zodResolver } from '@vritti/quantum-ui/zod';
import { Plus, Trash2 } from 'lucide-react';
import type React from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { useCreatePricingScheme, useUpdatePricingScheme } from '@/hooks/organization/pricing';
import {
  type CreatePricingSchemeFormData,
  type CreatePricingSchemeFormInput,
  createPricingSchemeSchema,
  type PricingSchemeData,
  PricingSchemeStepKindValues,
  type UpdatePricingSchemeFormData,
  type UpdatePricingSchemeFormInput,
  updatePricingSchemeSchema,
} from '@/schemas/pricing';
import { PriceElementSelector } from '@/selectors/price-element';

interface DialogProps {
  onSuccess: () => void;
  onCancel: () => void;
}

export const AddPricingSchemeDialog: React.FC<DialogProps> = ({ onSuccess, onCancel }) => {
  const form = useForm<CreatePricingSchemeFormInput, unknown, CreatePricingSchemeFormData>({
    resolver: zodResolver(createPricingSchemeSchema),
    defaultValues: {
      code: '',
      name: '',
      steps: [{ stepNumber: 10, kind: PricingSchemeStepKindValues.ELEMENT, fromStepNumber: null }],
    },
  });
  const createMutation = useCreatePricingScheme({ onSuccess });
  const steps = useFieldArray({ control: form.control, name: 'steps' });

  // Step numbers go up in tens so a step can be slotted in between later
  const nextStepNumber = () => Math.max(0, ...form.getValues('steps').map((step) => step.stepNumber)) + 10;

  return (
    <Form form={form} mutation={createMutation} resetOnSuccess onCancel={onCancel}>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
        <TextField name="name" label="Name" placeholder="e.g. Retail pricing" />
        <TextField name="code" label="Code" placeholder="e.g. retail-pricing" />
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Typography variant="body2" className="font-medium">
              Steps
            </Typography>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  steps.append({
                    stepNumber: nextStepNumber(),
                    kind: PricingSchemeStepKindValues.ELEMENT,
                    fromStepNumber: null,
                  })
                }
              >
                <Plus className="mr-1 size-3" />
                Add Element
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  steps.append({
                    stepNumber: nextStepNumber(),
                    kind: PricingSchemeStepKindValues.SUBTOTAL,
                    label: '',
                    fromStepNumber: null,
                  })
                }
              >
                <Plus className="mr-1 size-3" />
                Add Subtotal
              </Button>
            </div>
          </div>
          {steps.fields.map((field, index) => (
            <div key={field.id} className="flex items-start gap-1.5 rounded-lg border p-2">
              <div className="min-h-14 w-20">
                <TextField name={`steps.${index}.stepNumber`} placeholder="e.g. 10" type="number" integer positive />
              </div>
              {field.kind === PricingSchemeStepKindValues.ELEMENT ? (
                <>
                  <div className="min-h-14 flex-1">
                    <PriceElementSelector name={`steps.${index}.priceElementId`} label="" />
                  </div>
                  <div className="min-h-14 w-36">
                    <TextField
                      name={`steps.${index}.fromStepNumber`}
                      placeholder="% of step, e.g. 10"
                      type="number"
                      integer
                      positive
                    />
                  </div>
                </>
              ) : (
                <div className="min-h-14 flex-1">
                  <TextField name={`steps.${index}.label`} placeholder="e.g. Net price" />
                </div>
              )}
              <div className="flex h-9 items-center">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="text-destructive-ink hover:bg-destructive/10 hover:text-destructive-ink"
                  onClick={() => steps.remove(index)}
                  disabled={steps.fields.length <= 1}
                  disabledTip="A pricing scheme needs at least one step"
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Add Pricing Scheme
        </Button>
      </DialogActions>
    </Form>
  );
};

export const EditPricingSchemeDialog: React.FC<DialogProps & { scheme: PricingSchemeData }> = ({
  scheme,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<UpdatePricingSchemeFormInput, unknown, UpdatePricingSchemeFormData>({
    resolver: zodResolver(updatePricingSchemeSchema),
    defaultValues: {
      name: scheme.name,
      steps: scheme.steps.map((step) => ({
        stepNumber: step.stepNumber,
        kind: step.kind,
        ...(step.priceElementId ? { priceElementId: step.priceElementId } : {}),
        ...(step.label ? { label: step.label } : {}),
        fromStepNumber: step.fromStepNumber,
      })),
    },
  });
  const updateMutation = useUpdatePricingScheme({ onSuccess });
  const steps = useFieldArray({ control: form.control, name: 'steps' });

  // Step numbers go up in tens so a step can be slotted in between later
  const nextStepNumber = () => Math.max(0, ...form.getValues('steps').map((step) => step.stepNumber)) + 10;

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: scheme.id, data })}
    >
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
        <TextField name="name" label="Name" placeholder="e.g. Retail pricing" />
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Typography variant="body2" className="font-medium">
              Steps
            </Typography>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  steps.append({
                    stepNumber: nextStepNumber(),
                    kind: PricingSchemeStepKindValues.ELEMENT,
                    fromStepNumber: null,
                  })
                }
              >
                <Plus className="mr-1 size-3" />
                Add Element
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  steps.append({
                    stepNumber: nextStepNumber(),
                    kind: PricingSchemeStepKindValues.SUBTOTAL,
                    label: '',
                    fromStepNumber: null,
                  })
                }
              >
                <Plus className="mr-1 size-3" />
                Add Subtotal
              </Button>
            </div>
          </div>
          {steps.fields.map((field, index) => (
            <div key={field.id} className="flex items-start gap-1.5 rounded-lg border p-2">
              <div className="min-h-14 w-20">
                <TextField name={`steps.${index}.stepNumber`} placeholder="e.g. 10" type="number" integer positive />
              </div>
              {field.kind === PricingSchemeStepKindValues.ELEMENT ? (
                <>
                  <div className="min-h-14 flex-1">
                    <PriceElementSelector name={`steps.${index}.priceElementId`} label="" />
                  </div>
                  <div className="min-h-14 w-36">
                    <TextField
                      name={`steps.${index}.fromStepNumber`}
                      placeholder="% of step, e.g. 10"
                      type="number"
                      integer
                      positive
                    />
                  </div>
                </>
              ) : (
                <div className="min-h-14 flex-1">
                  <TextField name={`steps.${index}.label`} placeholder="e.g. Net price" />
                </div>
              )}
              <div className="flex h-9 items-center">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="text-destructive-ink hover:bg-destructive/10 hover:text-destructive-ink"
                  onClick={() => steps.remove(index)}
                  disabled={steps.fields.length <= 1}
                  disabledTip="A pricing scheme needs at least one step"
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </div>
          ))}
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
