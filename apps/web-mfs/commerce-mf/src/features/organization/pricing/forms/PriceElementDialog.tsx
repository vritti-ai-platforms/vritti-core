import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { Select, type SelectValue } from '@vritti/quantum-ui/Select';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useCreatePriceElement, useUpdatePriceElement } from '@/hooks/organization/pricing';
import {
  type CreatePriceElementFormData,
  createPriceElementSchema,
  PriceCalculationValues,
  type PriceElementData,
  PriceElementKindValues,
  PriceElementSourceValues,
  priceCalculationOptions,
  priceElementKindOptions,
  priceElementSourceOptions,
  type UpdatePriceElementFormData,
  updatePriceElementSchema,
} from '@/schemas/pricing';
import { PriceSearchSequenceSelector } from '@/selectors/price-search-sequence';

interface DialogProps {
  onSuccess: () => void;
  onCancel: () => void;
}

// Kind, source and calculation are fixed once the element exists, so they are only on the add form
export const AddPriceElementDialog: React.FC<DialogProps> = ({ onSuccess, onCancel }) => {
  const form = useForm<CreatePriceElementFormData>({
    resolver: zodResolver(createPriceElementSchema),
    defaultValues: {
      code: '',
      name: '',
      kind: PriceElementKindValues.PRICE,
      source: PriceElementSourceValues.RECORD,
      calculation: PriceCalculationValues.AMOUNT_PER_UNIT,
    },
  });
  const createMutation = useCreatePriceElement({ onSuccess });
  const kind = useWatch({ control: form.control, name: 'kind' });
  const source = useWatch({ control: form.control, name: 'source' });
  const isPrice = kind === PriceElementKindValues.PRICE;
  const fromRecords = source === PriceElementSourceValues.RECORD;

  // A price is an amount per unit, and only a price can come from the MRP or the cost
  const handleKindChange = (next: SelectValue) => {
    if (next === PriceElementKindValues.PRICE) {
      form.setValue('calculation', PriceCalculationValues.AMOUNT_PER_UNIT);
      return;
    }
    form.setValue('source', PriceElementSourceValues.RECORD);
  };

  return (
    <Form form={form} mutation={createMutation} resetOnSuccess onCancel={onCancel}>
      <div className="space-y-4">
        <TextField name="name" label="Name" placeholder="e.g. Trade discount" />
        <TextField name="code" label="Code" placeholder="e.g. trade-discount" />
        <Select
          name="kind"
          label="Kind"
          options={priceElementKindOptions}
          clearable={false}
          onChange={handleKindChange}
        />
        <Select
          name="source"
          label="Value Comes From"
          options={priceElementSourceOptions}
          clearable={false}
          disabled={!isPrice}
          disabledTip="A discount or surcharge always comes from its price records"
          onChange={(next: SelectValue) => {
            if (next !== PriceElementSourceValues.RECORD) form.resetField('priceSearchSequenceId');
          }}
        />
        <Select
          name="calculation"
          label="Calculated As"
          options={priceCalculationOptions}
          clearable={false}
          disabled={isPrice}
          disabledTip="A price is always an amount per unit"
        />
        <PriceSearchSequenceSelector
          name="priceSearchSequenceId"
          disabled={!fromRecords}
          disabledTip="A price taken from the MRP or the cost has no records to search"
        />
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Add Price Element
        </Button>
      </DialogActions>
    </Form>
  );
};

export const EditPriceElementDialog: React.FC<DialogProps & { element: PriceElementData }> = ({
  element,
  onSuccess,
  onCancel,
}) => {
  const fromRecords = element.source === PriceElementSourceValues.RECORD;
  const form = useForm<UpdatePriceElementFormData>({
    resolver: zodResolver(updatePriceElementSchema),
    defaultValues: {
      name: element.name,
      ...(element.priceSearchSequenceId ? { priceSearchSequenceId: element.priceSearchSequenceId } : {}),
    },
  });
  const updateMutation = useUpdatePriceElement({ onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: element.id, data })}
    >
      <div className="space-y-4">
        <TextField name="name" label="Name" placeholder="e.g. Trade discount" />
        <PriceSearchSequenceSelector
          name="priceSearchSequenceId"
          disabled={!fromRecords}
          disabledTip="A price taken from the MRP or the cost has no records to search"
        />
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
