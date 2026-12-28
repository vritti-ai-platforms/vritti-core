import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useCreateUom } from '@/hooks/organization/uom';
import { buildCreateUomSchema, type CreateUomFormData } from '@/schemas/uom';
import type { UomMeasureData } from '@/schemas/uom-measures';
import { DECIMALS_FIELD, OWN_UOM_NAME_FIELDS, sizeFields } from './OwnUomFields';

interface AddMeasureUnitDialogProps {
  measure: UomMeasureData;
  onSuccess: () => void;
  onCancel: () => void;
}

// Adds a unit of the organization's own to a measure, sized in its main unit; the first of an own measure is that unit
export const AddMeasureUnitDialog: React.FC<AddMeasureUnitDialogProps> = ({ measure, onSuccess, onCancel }) => {
  const isSized = measure.mainUnitSymbol !== null;
  const form = useForm<CreateUomFormData>({
    resolver: zodResolver(buildCreateUomSchema({ isSized })),
    defaultValues: { name: '', symbol: '', unCode: '', uomQty: 1, decimals: 0 },
  });
  const createMutation = useCreateUom({ onSuccess });

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={({ unCode, uomQty, baseUomQty, ...data }) => ({
        ...data,
        measure: measure.key,
        ...(unCode && { unCode }),
        ...(isSized && { uomQty, baseUomQty }),
      })}
    >
      {OWN_UOM_NAME_FIELDS}
      {measure.mainUnitSymbol !== null && sizeFields(measure.mainUnitSymbol)}
      {DECIMALS_FIELD}
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add Unit
        </Button>
      </DialogActions>
    </Form>
  );
};
