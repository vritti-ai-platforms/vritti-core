import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { Select } from '@vritti/quantum-ui/Select';
import { Switch } from '@vritti/quantum-ui/Switch';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useUpdateUomDimension } from '@/hooks/organization/uom-dimensions';
import { UomKindValues } from '@/schemas/uom';
import {
  buildUpdateUomDimensionSchema,
  measurePayload,
  UOM_MEASURE_BASE_LABEL,
  type UomDimensionDetailData,
  type UpdateUomDimensionFormData,
  uomMeasureOptions,
} from '@/schemas/uom-dimensions';
import { UomSelector } from '@/selectors/uom';

interface EditUomDimensionDialogProps {
  dimension: UomDimensionDetailData;
  onSuccess: () => void;
  onCancel: () => void;
}

export const EditUomDimensionDialog: React.FC<EditUomDimensionDialogProps> = ({ dimension, onSuccess, onCancel }) => {
  const { baseUnits } = dimension;
  const schema = useMemo(
    () =>
      buildUpdateUomDimensionSchema({
        baseUnitIds: baseUnits.map((unit) => unit.id),
        wasPhysical: dimension.isPhysical,
      }),
    [baseUnits, dimension.isPhysical],
  );
  const form = useForm<UpdateUomDimensionFormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      code: dimension.code,
      name: dimension.name,
      description: dimension.description ?? '',
      isPhysical: dimension.isPhysical,
      ...(dimension.measure ? { measure: dimension.measure } : {}),
      measureBaseSize: dimension.measureBaseSize,
    },
  });
  const [isPhysical, baseUnitId, measure] = useWatch({
    control: form.control,
    name: ['isPhysical', 'baseUnitId', 'measure'],
  });

  const updateMutation = useUpdateUomDimension({ onSuccess });

  // Marking it physical while it has several base units picks the one the others come to derive from
  const joinsBaseUnits = isPhysical && !dimension.isPhysical && baseUnits.length > 1;
  const base = baseUnits.find((unit) => unit.id === baseUnitId);
  const otherBaseUnits = baseUnits.filter((unit) => unit.id !== baseUnitId);

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      fieldMapping={{ conversions: 'baseUnitId', baseUomQty: 'baseUnitId' }}
      transformSubmit={(data) => ({
        id: dimension.id,
        data: {
          code: data.code,
          name: data.name,
          description: data.description,
          isPhysical: data.isPhysical,
          ...measurePayload(data),
          ...(joinsBaseUnits
            ? {
                baseUnitId: data.baseUnitId,
                conversions: otherBaseUnits.map((unit) => ({
                  uomId: unit.id,
                  uomQty: data.conversions?.[unit.id]?.uomQty ?? 0,
                  baseUomQty: data.conversions?.[unit.id]?.baseUomQty ?? 0,
                })),
              }
            : {}),
        },
      })}
    >
      <TextField name="code" label="Code" placeholder="e.g. weight" />
      <TextField name="name" label="Name" placeholder="e.g. Weight" />
      <TextArea name="description" label="Description" />
      <Switch
        name="isPhysical"
        label="Physical measure"
        description="One base unit, e.g. kg for weight"
        disabled={dimension.isPhysical}
        disabledTip="A physical measure stays physical"
      />
      <Select
        name="measure"
        label="Measures"
        placeholder="Neither weight nor volume"
        options={uomMeasureOptions}
        clearable
        disabled={!isPhysical}
        disabledTip="Only a physical measure can hold the weights or the volumes"
      />
      {isPhysical && measure ? (
        <TextField
          name="measureBaseSize"
          label={`${UOM_MEASURE_BASE_LABEL[measure]} in One Base Unit`}
          type="number"
          placeholder="e.g. 1000"
          positive
        />
      ) : null}

      {joinsBaseUnits ? (
        <>
          <UomSelector
            name="baseUnitId"
            label="Base unit"
            placeholder="Pick the base unit"
            kind={UomKindValues.BASE}
            dimensionId={dimension.id}
          />
          {base
            ? otherBaseUnits.map((unit) => (
                <div key={unit.id} className="grid grid-cols-2 gap-3">
                  <TextField
                    name={`conversions.${unit.id}.uomQty`}
                    label={`Count of ${unit.symbol}`}
                    type="number"
                    placeholder="e.g. 1000"
                    integer
                    positive
                  />
                  <TextField
                    name={`conversions.${unit.id}.baseUomQty`}
                    label={`Count of ${base.symbol}`}
                    type="number"
                    placeholder="e.g. 1"
                    integer
                    positive
                  />
                </div>
              ))
            : null}
        </>
      ) : null}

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
