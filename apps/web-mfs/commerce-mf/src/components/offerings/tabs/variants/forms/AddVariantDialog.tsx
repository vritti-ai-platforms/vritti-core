import { Alert } from '@vritti/quantum-ui/Alert';
import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { Select } from '@vritti/quantum-ui/Select';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { buildAddVariantSchema, deriveCode, type OfferingData, type VariantOptionData } from '@/schemas/offerings';
import { UomSelector } from '@/selectors/uom';
import type { UseCreateOfferingVariant } from '../../../types';

interface AddVariantDialogProps {
  offering: OfferingData;
  options: VariantOptionData[];
  useCreate: UseCreateOfferingVariant;
  onSuccess: () => void;
  onCancel: () => void;
}

// The matrix wizard covers batches; this is the one-off — a single combination picked by hand.
export const AddVariantDialog: React.FC<AddVariantDialogProps> = ({
  offering,
  options,
  useCreate,
  onSuccess,
  onCancel,
}) => {
  const schema = useMemo(() => buildAddVariantSchema(options), [options]);
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      ...Object.fromEntries(options.map((option) => [option.id, ''])),
      externalSku: '',
    },
  });

  const values = useWatch({ control: form.control });
  const createMutation = useCreate({ onSuccess });

  // Mirrors what the server will derive, so the Code is visible before committing to it
  const codePreview = useMemo(() => {
    const valueIds = options.map((option) => (values as Record<string, string>)[option.id]).filter(Boolean);
    return valueIds.length > 0 ? deriveCode(offering.code, options, valueIds) : null;
  }, [options, values, offering.code]);

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        offeringId: offering.id,
        salesUomId: data.salesUomId,
        valueIds: options.map((option) => (data as Record<string, string>)[option.id]).filter(Boolean),
        externalSku: data.externalSku || null,
      })}
    >
      <div className="flex flex-col gap-4">
        {options.map((option) => (
          <Select
            key={option.id}
            name={option.id}
            label={option.name}
            placeholder={`Select ${option.name.toLowerCase()}`}
            options={option.values.map((value) => ({ value: value.id, label: value.value }))}
          />
        ))}

        <UomSelector
          name="salesUomId"
          label="Sold in"
          placeholder="Select a unit"
          description="How a customer buys one of these."
        />

        <TextField
          name="externalSku"
          label="External Code"
          description="A marketplace or barcode reference. The internal Code is always derived."
        />

        {codePreview && <Alert variant="default" title="Code" description={codePreview} />}
      </div>

      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add Variant
        </Button>
      </DialogActions>
    </Form>
  );
};
