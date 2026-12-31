import { FormSection } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { MAX_UOM_DECIMALS } from '@/schemas/uom';

// Returns the name, symbol and document code of a unit of the organization's own, with an example the list doesn't have
export function nameFields(example: { name: string; symbol: string }) {
  return (
    <>
      <TextField name="name" label="Name" placeholder={`e.g. ${example.name}`} />
      {symbolFields(example.symbol)}
    </>
  );
}

// Returns the symbol and document code of a unit of the organization's own
export function symbolFields(example: string) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <TextField name="symbol" label="Symbol" placeholder={`e.g. ${example}`} />
      <TextField name="unCode" label="Code on Electronic Documents" />
    </div>
  );
}

export const DECIMALS_FIELD = (
  <TextField
    name="decimals"
    label="Decimals"
    type="number"
    integer
    placeholder="e.g. 0"
    description={`How many decimals a quantity can have, up to ${MAX_UOM_DECIMALS}. 0 means whole numbers.`}
  />
);

interface SizeFieldsOptions {
  // The unit's name as entered so far
  unitName: string;
  baseSymbol: string;
  description?: string;
  disabled?: boolean;
}

// Returns a unit's size as an equation, each side labelled with its unit: 1 Maund = 40 kg
export function sizeFields({ unitName, baseSymbol, description, disabled }: SizeFieldsOptions) {
  return (
    <FormSection
      title="Size"
      description={description}
      contentClassName="grid grid-cols-[1fr_auto_1fr] items-start gap-3"
    >
      <TextField
        name="uomQty"
        label={unitName.trim() === '' ? 'New Unit' : unitName}
        type="number"
        integer
        positive
        required
        placeholder="e.g. 1"
        disabled={disabled}
      />
      <span className="pt-8 text-muted-foreground">=</span>
      <TextField
        name="baseUomQty"
        label={baseSymbol}
        type="number"
        integer
        positive
        required
        placeholder="e.g. 40"
        disabled={disabled}
      />
    </FormSection>
  );
}
