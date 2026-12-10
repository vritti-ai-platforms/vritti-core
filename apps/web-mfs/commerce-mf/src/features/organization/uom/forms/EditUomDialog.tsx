import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { RadioGroup } from '@vritti/quantum-ui/RadioGroup';
import { Switch } from '@vritti/quantum-ui/Switch';
import { TextField } from '@vritti/quantum-ui/TextField';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useUpdateUom } from '@/hooks/organization/uom';
import { type UomData, type UomFormData, UomKindValues, uomFormResolver } from '@/schemas/uom';
import { UomSelector } from '@/selectors/uom';

interface EditUomDialogProps {
  uom: UomData;
  onSuccess: () => void;
  onCancel: () => void;
}

const kindOptions = [
  { value: UomKindValues.BASE, label: 'Base unit' },
  { value: UomKindValues.DERIVED, label: 'Derived unit' },
];

// Edits a unit's name, symbol, decimals and size; its kind and base stay as created
export const EditUomDialog: React.FC<EditUomDialogProps> = ({ uom, onSuccess, onCancel }) => {
  const isDerived = uom.baseUnitId !== null;

  const form = useForm<UomFormData>({
    resolver: uomFormResolver,
    defaultValues: {
      name: uom.name,
      symbol: uom.symbol,
      kind: isDerived ? UomKindValues.DERIVED : UomKindValues.BASE,
      baseUnitId: uom.baseUnitId ?? undefined,
      baseUomQty: uom.baseUomQty,
      uomQty: uom.uomQty,
      allowDecimal: uom.allowDecimal,
    },
  });

  const updateMutation = useUpdateUom({ onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        id: uom.id,
        data: {
          name: data.name,
          symbol: data.symbol,
          ...(isDerived ? { baseUomQty: data.baseUomQty ?? 1, uomQty: data.uomQty ?? 1 } : {}),
          allowDecimal: data.allowDecimal,
        },
      })}
    >
      <RadioGroup name="kind" label="Kind" options={kindOptions} orientation="horizontal" disabled />
      <TextField name="name" label="Name" placeholder="e.g. Kilogram" />
      <TextField name="symbol" label="Symbol" placeholder="e.g. kg" />

      {isDerived ? (
        <>
          <UomSelector
            name="baseUnitId"
            label="Base unit"
            kind={UomKindValues.BASE}
            dimensionId={uom.dimensionId}
            disabled
          />
          <div className="grid grid-cols-2 gap-3">
            <TextField name="uomQty" label="Count of this unit" type="number" placeholder="e.g. 1" integer positive />
            <TextField
              name="baseUomQty"
              label={`Count of ${uom.baseUnitSymbol ?? 'base units'}`}
              type="number"
              placeholder="e.g. 1000"
              integer
              positive
            />
          </div>
        </>
      ) : null}

      <Switch name="allowDecimal" label="Allow Decimal" description="Quantities can have decimals, e.g. 1.5" />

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
