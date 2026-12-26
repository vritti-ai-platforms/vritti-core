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
  isPercentCalculation,
  PriceCalculationValues,
  type PriceElementData,
  type PriceElementKind,
  PriceElementKindValues,
  type PriceElementSource,
  PriceElementSourceValues,
  PriceScaleBasisValues,
  priceCalculationOptions,
  priceElementKindOptions,
  priceElementSourceOptions,
  priceScaleBasisOptions,
  priceScaleTypeOptions,
  type UpdatePriceElementFormData,
  updatePriceElementSchema,
} from '@/schemas/pricing';
import { PriceSearchSequenceSelector } from '@/selectors/price-search-sequence';

// Where an element of each kind can take its value from
const SOURCES_OF_KIND: Record<PriceElementKind, PriceElementSource[]> = {
  PRICE: [PriceElementSourceValues.RECORD, PriceElementSourceValues.MRP, PriceElementSourceValues.COST],
  DISCOUNT: [PriceElementSourceValues.RECORD],
  SURCHARGE: [PriceElementSourceValues.RECORD],
  TAX: [PriceElementSourceValues.TAX_RULES, PriceElementSourceValues.RECORD],
};

interface DialogProps {
  onSuccess: () => void;
  onCancel: () => void;
}

// Kind, source and calculation are fixed once the element exists, so they are only on the add form; the scale basis
// and the search sequence can change later
export const AddPriceElementDialog: React.FC<DialogProps> = ({ onSuccess, onCancel }) => {
  const form = useForm<CreatePriceElementFormData>({
    resolver: zodResolver(createPriceElementSchema),
    defaultValues: {
      code: '',
      name: '',
      kind: PriceElementKindValues.PRICE,
      source: PriceElementSourceValues.RECORD,
      calculation: PriceCalculationValues.AMOUNT_PER_UNIT,
      scaleBasis: PriceScaleBasisValues.NONE,
    },
  });
  const createMutation = useCreatePriceElement({ onSuccess });
  const kind = useWatch({ control: form.control, name: 'kind' });
  const source = useWatch({ control: form.control, name: 'source' });
  const scaleBasis = useWatch({ control: form.control, name: 'scaleBasis' });
  const fromRecords = source === PriceElementSourceValues.RECORD;
  const fromTaxRules = source === PriceElementSourceValues.TAX_RULES;
  const sources = SOURCES_OF_KIND[kind];

  // An element not read from price records has no records to search or to hold scales
  const clearRecordFields = () => {
    form.resetField('priceSearchSequenceId');
    form.setValue('scaleBasis', PriceScaleBasisValues.NONE);
    form.setValue('scaleType', undefined);
  };

  // Only a price can come from the MRP or the cost. A tax starts on the tax rules, and only a tax can be a percent
  // already inside the price
  const handleKindChange = (next: SelectValue) => {
    if (next === PriceElementKindValues.TAX) {
      form.setValue('source', PriceElementSourceValues.TAX_RULES);
      form.setValue('calculation', PriceCalculationValues.PERCENT);
      clearRecordFields();
      return;
    }
    if (next !== PriceElementKindValues.PRICE || form.getValues('source') === PriceElementSourceValues.TAX_RULES) {
      form.setValue('source', PriceElementSourceValues.RECORD);
    }
    if (form.getValues('calculation') === PriceCalculationValues.PERCENT_INCLUDED) {
      form.setValue('calculation', PriceCalculationValues.PERCENT);
    }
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
          options={priceElementSourceOptions.filter((option) => sources.includes(option.value))}
          clearable={false}
          disabled={sources.length === 1}
          disabledTip="A discount or surcharge always comes from its price records"
          onChange={(next: SelectValue) => {
            if (next === PriceElementSourceValues.RECORD) return;
            form.setValue(
              'calculation',
              next === PriceElementSourceValues.TAX_RULES
                ? PriceCalculationValues.PERCENT
                : PriceCalculationValues.AMOUNT_PER_UNIT,
            );
            clearRecordFields();
          }}
        />
        <Select
          name="calculation"
          label="Calculated As"
          options={
            fromTaxRules
              ? priceCalculationOptions.filter((option) => isPercentCalculation(option.value))
              : priceCalculationOptions
          }
          clearable={false}
          disabled={!fromRecords && !fromTaxRules}
          disabledTip="A price taken from the MRP or the cost is an amount per unit"
        />
        <Select
          name="scaleBasis"
          label="Scales"
          options={priceScaleBasisOptions}
          clearable={false}
          disabled={!fromRecords}
          disabledTip="Only an element read from price records holds scales"
          onChange={(next: SelectValue) => {
            if (next === PriceScaleBasisValues.NONE) form.setValue('scaleType', undefined);
          }}
        />
        <Select
          name="scaleType"
          label="Scale Type"
          placeholder="Chosen on each price record"
          options={priceScaleTypeOptions}
          clearable
          disabled={scaleBasis === PriceScaleBasisValues.NONE}
          disabledTip="Only for an element whose records hold scales"
        />
        <PriceSearchSequenceSelector
          name="priceSearchSequenceId"
          disabled={!fromRecords}
          disabledTip="Only an element read from price records has records to search"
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
      scaleBasis: element.scaleBasis,
      ...(element.scaleType ? { scaleType: element.scaleType } : {}),
      ...(element.priceSearchSequenceId ? { priceSearchSequenceId: element.priceSearchSequenceId } : {}),
    },
  });
  const updateMutation = useUpdatePriceElement({ onSuccess });
  const scaleBasis = useWatch({ control: form.control, name: 'scaleBasis' });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: element.id, data })}
    >
      <div className="space-y-4">
        <TextField name="name" label="Name" placeholder="e.g. Trade discount" />
        <Select
          name="scaleBasis"
          label="Scales"
          options={priceScaleBasisOptions}
          clearable={false}
          disabled={!fromRecords}
          disabledTip="Only an element read from price records holds scales"
          onChange={(next: SelectValue) => {
            if (next === PriceScaleBasisValues.NONE) form.setValue('scaleType', undefined);
          }}
        />
        <Select
          name="scaleType"
          label="Scale Type"
          placeholder="Chosen on each price record"
          options={priceScaleTypeOptions}
          clearable
          disabled={scaleBasis === PriceScaleBasisValues.NONE}
          disabledTip="Only for an element whose records hold scales"
        />
        <PriceSearchSequenceSelector
          name="priceSearchSequenceId"
          disabled={!fromRecords}
          disabledTip="Only an element read from price records has records to search"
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
