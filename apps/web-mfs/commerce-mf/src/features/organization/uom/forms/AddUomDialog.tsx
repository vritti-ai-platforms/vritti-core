import { Button } from '@vritti/quantum-ui/Button';
import { useContextState } from '@vritti/quantum-ui/ContextBar';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { RadioGroup } from '@vritti/quantum-ui/RadioGroup';
import { Switch } from '@vritti/quantum-ui/Switch';
import { TextField } from '@vritti/quantum-ui/TextField';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useCreateUom } from '@/hooks/organization/uom';
import { type UomFormData, UomKindValues, uomFormResolver } from '@/schemas/uom';
import type { UomDimensionDetailData } from '@/schemas/uom-dimensions';
import { type UomOption, UomSelector } from '@/selectors/uom';

interface AddUomDialogProps {
  dimension: UomDimensionDetailData;
  onSuccess: () => void;
  onCancel: () => void;
}

const kindOptions = [
  { value: 'base', label: 'Base unit' },
  { value: 'derived', label: 'Derived unit' },
];

export const AddUomDialog: React.FC<AddUomDialogProps> = ({ dimension, onSuccess, onCancel }) => {
  // A physical dimension's units after the first derive from its one base unit
  const physicalBase = dimension.isPhysical ? dimension.baseUnits[0] : undefined;
  const form = useForm<UomFormData>({
    resolver: uomFormResolver,
    defaultValues: {
      name: '',
      symbol: '',
      kind: physicalBase ? 'derived' : 'base',
      baseUnitId: physicalBase?.id,
      baseUomQty: 1,
      uomQty: 1,
      allowDecimal: false,
    },
  });

  const kind = useWatch({ control: form.control, name: 'kind' });
  const createMutation = useCreateUom({ onSuccess });
  const basePicker = useContextState<UomOption>({});

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        name: data.name,
        symbol: data.symbol,
        dimensionId: dimension.id,
        baseUnitId: data.kind === 'base' ? null : data.baseUnitId,
        baseUomQty: data.kind === 'base' ? 1 : (data.baseUomQty ?? 1),
        uomQty: data.kind === 'base' ? 1 : (data.uomQty ?? 1),
        allowDecimal: data.allowDecimal,
      })}
    >
      <RadioGroup
        name="kind"
        label="Kind"
        options={kindOptions}
        orientation="horizontal"
        disabled={dimension.isPhysical}
      />
      <TextField name="name" label="Name" placeholder="e.g. Kilogram" />
      <TextField name="symbol" label="Symbol" placeholder="e.g. kg" />

      {kind === 'derived' ? (
        <>
          <UomSelector
            name="baseUnitId"
            label="Base unit"
            placeholder="Select base unit"
            kind={UomKindValues.BASE}
            dimensionId={dimension.id}
            disabled={!!physicalBase}
            context={basePicker}
          />
          <div className="grid grid-cols-2 gap-3">
            <TextField name="uomQty" label="Count of this unit" type="number" placeholder="e.g. 1" integer positive />
            <TextField
              name="baseUomQty"
              label={`Count of ${basePicker.selectedOption?.additionals.symbol ?? 'base units'}`}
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
        <Button type="submit" loadingText="Creating...">
          Add UOM
        </Button>
      </DialogActions>
    </Form>
  );
};
