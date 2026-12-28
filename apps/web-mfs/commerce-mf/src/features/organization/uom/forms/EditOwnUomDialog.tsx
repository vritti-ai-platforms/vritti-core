import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useUpdateUom } from '@/hooks/organization/uom';
import { buildUpdateOwnUomSchema, type UomData, type UpdateOwnUomFormData } from '@/schemas/uom';
import { DECIMALS_FIELD, OWN_UOM_NAME_FIELDS, sizeFields } from './OwnUomFields';

interface EditOwnUomDialogProps {
  id: string;
  unit: UomData;
  onSuccess: () => void;
  onCancel: () => void;
}

// Edits a unit of the organization's own; its size only while nothing uses it
export const EditOwnUomDialog: React.FC<EditOwnUomDialogProps> = ({ id, unit, onSuccess, onCancel }) => {
  const isSized = unit.baseSymbol !== null;
  const form = useForm<UpdateOwnUomFormData>({
    resolver: zodResolver(buildUpdateOwnUomSchema({ isSized })),
    defaultValues: {
      name: unit.name,
      symbol: unit.symbol,
      unCode: unit.unCode ?? '',
      uomQty: unit.uomQty,
      baseUomQty: unit.baseUomQty,
      decimals: unit.decimals,
    },
  });
  const updateMutation = useUpdateUom({ onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={({ unCode, uomQty, baseUomQty, ...data }) => ({
        id,
        data: {
          ...data,
          unCode: unCode ? unCode : null,
          ...(isSized && !unit.isUsed && { uomQty, baseUomQty }),
        },
      })}
    >
      {OWN_UOM_NAME_FIELDS}
      {unit.baseSymbol !== null && sizeFields(unit.baseSymbol, unit.isUsed)}
      {DECIMALS_FIELD}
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
