import { Button } from '@vritti/quantum-ui/Button';
import { useContextState } from '@vritti/quantum-ui/ContextBar';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useCreateUom } from '@/hooks/organization/uom';
import { buildCreateUomSchema, type CreateUomFormData, NewUomKindValues, UomKindValues } from '@/schemas/uom';
import { type UomOption, UomSelector } from '@/selectors/uom';
import { DECIMALS_FIELD, nameFields, sizeFields } from './OwnUomFields';

interface AddPackingUnitDialogProps {
  onSuccess: () => void;
  onCancel: () => void;
}

// Adds a packing unit of the organization's own, sized in another one when it always holds the same number
export const AddPackingUnitDialog: React.FC<AddPackingUnitDialogProps> = ({ onSuccess, onCancel }) => {
  const form = useForm<CreateUomFormData>({
    resolver: zodResolver(buildCreateUomSchema({ isSized: false })),
    defaultValues: { name: '', symbol: '', unCode: '', uomQty: 1, decimals: 0 },
  });
  const unitName = useWatch({ control: form.control, name: 'name' });
  const createMutation = useCreateUom({ onSuccess });
  const basePicker = useContextState<UomOption>({});
  const baseUnit = basePicker.selectedOption;

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={({ unCode, baseUnitId, uomQty, baseUomQty, ...data }) => ({
        ...data,
        kind: NewUomKindValues.PACKING,
        ...(unCode && { unCode }),
        ...(baseUnitId && { size: { baseUnitId, uomQty, baseUomQty } }),
      })}
    >
      {nameFields({ name: 'Respule', symbol: 'resp' })}
      <UomSelector
        name="baseUnitId"
        label="Always a Number Of"
        placeholder="Select packing unit"
        kind={UomKindValues.PACKING}
        clearable
        context={basePicker}
        description="Only when it is the same for every item, like a dozen pieces. Leave empty for a box or a strip."
      />
      {baseUnit && sizeFields({ unitName, baseSymbol: baseUnit.additionals.symbol })}
      {DECIMALS_FIELD}
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add Packing Unit
        </Button>
      </DialogActions>
    </Form>
  );
};
