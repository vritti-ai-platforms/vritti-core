import { TextField } from '@vritti/quantum-ui/TextField';
import { BASE_MEASURE_SYMBOLS, type Measure, MeasureValues } from '@/schemas/measures';
import { UomSelector } from '@/selectors/uom';

interface FigureFieldOptions {
  // What an empty figure means, shown in it
  placeholder: string;
  disabled?: boolean;
}

// Returns the unit a figure is in: empty is the small one, shown as the placeholder
function figureUnitField(name: string, measure: Measure, disabled?: boolean) {
  return (
    <UomSelector
      name={name}
      label="Unit"
      measure={measure}
      placeholder={BASE_MEASURE_SYMBOLS[measure]}
      clearable
      disabled={disabled}
    />
  );
}

// Returns a weight or volume field with the unit it is entered in beside it, as Form children
export function figureField(
  name: 'weight' | 'netWeight' | 'volume',
  label: string,
  { placeholder, disabled }: FigureFieldOptions,
) {
  const measure = name === 'volume' ? MeasureValues.VOLUME : MeasureValues.WEIGHT;
  return (
    <div className="grid grid-cols-2 gap-3">
      <TextField
        name={name}
        label={label}
        type="number"
        positive
        decimals={6}
        placeholder={placeholder}
        disabled={disabled}
      />
      {figureUnitField(`${name}UomId`, measure, disabled)}
    </div>
  );
}

// Returns the length, width and height fields with the one unit they share, as Form children
export function sizeFigureFields({ placeholder, disabled }: FigureFieldOptions) {
  return (
    <div className="grid grid-cols-4 gap-3">
      <TextField
        name="length"
        label="Length"
        type="number"
        positive
        decimals={6}
        placeholder={placeholder}
        disabled={disabled}
      />
      <TextField
        name="width"
        label="Width"
        type="number"
        positive
        decimals={6}
        placeholder={placeholder}
        disabled={disabled}
      />
      <TextField
        name="height"
        label="Height"
        type="number"
        positive
        decimals={6}
        placeholder={placeholder}
        disabled={disabled}
      />
      {figureUnitField('sizeUomId', MeasureValues.LENGTH, disabled)}
    </div>
  );
}
