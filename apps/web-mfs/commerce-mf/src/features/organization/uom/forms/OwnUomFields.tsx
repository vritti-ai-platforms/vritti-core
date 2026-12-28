import { TextField } from '@vritti/quantum-ui/TextField';
import { MAX_UOM_DECIMALS } from '@/schemas/uom';

// The name, symbol and document code of a unit of the organization's own
export const OWN_UOM_NAME_FIELDS = (
  <>
    <TextField name="name" label="Name" placeholder="e.g. Quintal" />
    <div className="grid grid-cols-2 gap-4">
      <TextField name="symbol" label="Symbol" placeholder="e.g. qtl" />
      <TextField name="unCode" label="Code on Electronic Documents" placeholder="e.g. DTN" />
    </div>
  </>
);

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

// Returns the two sides of a unit's size: how many of it come to how many of the unit it is sized in
export function sizeFields(baseSymbol: string, isUsed = false) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <TextField
        name="uomQty"
        label="This Many of the Unit"
        type="number"
        integer
        positive
        placeholder="e.g. 1"
        disabled={isUsed}
      />
      <TextField
        name="baseUomQty"
        label={`Come to This Many ${baseSymbol}`}
        type="number"
        integer
        positive
        placeholder="e.g. 100"
        disabled={isUsed}
        description={isUsed ? "It is in use, so its size can't change" : undefined}
      />
    </div>
  );
}
