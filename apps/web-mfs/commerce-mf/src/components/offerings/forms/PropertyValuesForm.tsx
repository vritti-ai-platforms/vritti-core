import type { UseMutationResult } from '@tanstack/react-query';
import { Button } from '@vritti/quantum-ui/Button';
import { DatePicker } from '@vritti/quantum-ui/Date';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { Select } from '@vritti/quantum-ui/Select';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { TextField } from '@vritti/quantum-ui/TextField';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type { AxiosError } from 'axios';
import { Plus, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import {
  BooleanChoiceValues,
  buildPropertyValuesSchema,
  type OfferingPropertyValueData,
  type PropertyValueEntries,
  type PropertyValuesFormData,
  toPropertyValueEntries,
  toPropertyValuesForm,
} from '@/schemas/offerings';
import { type PropertyType, PropertyTypeValues } from '@/schemas/properties';
import { PropertyAllowedNumberSelector } from '@/selectors/property-allowed-number';
import { PropertyValueSelector } from '@/selectors/property-value';
import { UomSelector } from '@/selectors/uom';

export interface ValuedProperty {
  propertyId: string;
  name: string;
  type: PropertyType;
  uomDimensionId: string | null;
  allowsOtherValues: boolean;
  allowedNumberCount: number;
  trueLabel: string | null;
  falseLabel: string | null;
}

interface PropertyValuesFormProps<TVariables> {
  property: ValuedProperty;
  takesSeveral: boolean;
  held: Pick<
    OfferingPropertyValueData,
    'valueId' | 'value' | 'numberValue' | 'uomId' | 'allowedNumberId' | 'booleanValue' | 'dateValue'
  >[];
  mutation: UseMutationResult<SuccessResponse, AxiosError, TVariables>;
  toVariables: (entries: PropertyValueEntries) => TVariables;
  onCancel: () => void;
}

// Enters what an offering or a variant holds for one property, with the field its type takes
export function PropertyValuesForm<TVariables>({
  property,
  takesSeveral,
  held,
  mutation,
  toVariables,
  onCancel,
}: PropertyValuesFormProps<TVariables>) {
  const { type, uomDimensionId, allowsOtherValues } = property;
  const offersNumbers = property.allowedNumberCount > 0;
  const shape = useMemo(
    () => ({ type, uomDimensionId, takesSeveral, offersNumbers, allowsOtherValues }),
    [type, uomDimensionId, takesSeveral, offersNumbers, allowsOtherValues],
  );
  const schema = useMemo(() => buildPropertyValuesSchema(shape), [shape]);
  const form = useForm<PropertyValuesFormData>({
    resolver: zodResolver(schema),
    defaultValues: toPropertyValuesForm(shape, held),
  });
  const numberFields = useFieldArray({ control: form.control, name: 'numbers', keyName: '_key' });
  const dateFields = useFieldArray({ control: form.control, name: 'dates', keyName: '_key' });
  const isListed = type === PropertyTypeValues.VALUE_LIST;
  const typesNumbers = type === PropertyTypeValues.NUMBER && (allowsOtherValues || !offersNumbers);
  const booleanOptions =
    property.trueLabel !== null && property.falseLabel !== null
      ? [
          { value: BooleanChoiceValues.YES, label: property.trueLabel },
          { value: BooleanChoiceValues.NO, label: property.falseLabel },
        ]
      : [];

  return (
    <Form
      form={form}
      mutation={mutation}
      onCancel={onCancel}
      transformSubmit={(data) => toVariables(toPropertyValueEntries(data))}
    >
      {type === PropertyTypeValues.TEXT && <TextArea name="text" label={property.name} />}

      {isListed && takesSeveral && (
        <PropertyValueSelector
          name="valueIds"
          label={property.name}
          propertyId={property.propertyId}
          multiple
          clearable
        />
      )}

      {isListed && !takesSeveral && (
        <PropertyValueSelector name="valueId" label={property.name} propertyId={property.propertyId} clearable />
      )}

      {type === PropertyTypeValues.BOOLEAN && takesSeveral && (
        <Select name="booleans" label={property.name} options={booleanOptions} multiple clearable />
      )}

      {type === PropertyTypeValues.BOOLEAN && !takesSeveral && (
        <Select name="boolean" label={property.name} options={booleanOptions} clearable />
      )}

      {type === PropertyTypeValues.NUMBER && offersNumbers && takesSeveral && (
        <PropertyAllowedNumberSelector
          name="allowedNumberIds"
          label={property.name}
          propertyId={property.propertyId}
          multiple
          clearable
        />
      )}

      {type === PropertyTypeValues.NUMBER && offersNumbers && !takesSeveral && (
        <PropertyAllowedNumberSelector
          name="allowedNumberId"
          label={property.name}
          propertyId={property.propertyId}
          clearable
        />
      )}

      {typesNumbers && (
        <div className="flex flex-col gap-2">
          {numberFields.fields.map((field, index) => (
            <div key={field._key} className="flex items-start gap-2">
              <TextField
                name={`numbers.${index}.number`}
                label={offersNumbers ? 'Another Number' : property.name}
                placeholder="e.g. 1.5"
              />
              {uomDimensionId !== null && (
                <UomSelector name={`numbers.${index}.uomId`} label="Unit" dimensionId={uomDimensionId} />
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="mt-6 text-muted-foreground"
                aria-label="Remove value"
                onClick={() => numberFields.remove(index)}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          ))}
          {(takesSeveral || numberFields.fields.length === 0) && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="self-start"
              startAdornment={<Plus className="size-4" />}
              onClick={() => numberFields.append({ number: '' })}
            >
              {offersNumbers ? 'Add Another Number' : 'Add Value'}
            </Button>
          )}
        </div>
      )}

      {type === PropertyTypeValues.DATE && (
        <div className="flex flex-col gap-2">
          {dateFields.fields.map((field, index) => (
            <div key={field._key} className="flex items-start gap-2">
              <DatePicker name={`dates.${index}.date`} label={property.name} />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="mt-6 text-muted-foreground"
                aria-label="Remove date"
                onClick={() => dateFields.remove(index)}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          ))}
          {(takesSeveral || dateFields.fields.length === 0) && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="self-start"
              startAdornment={<Plus className="size-4" />}
              onClick={() => dateFields.append({ date: '' })}
            >
              Add Date
            </Button>
          )}
        </div>
      )}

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
}
