import { TextField } from '@vritti/quantum-ui-native/TextField';
import { MAX_UOM_DECIMALS } from '../../../../schemas/uom/uom';

// The symbol and document code of a unit of the organization's own
export const SYMBOL_FIELDS = (
  <>
    <TextField name="symbol" label="Symbol" placeholder="e.g. qtl" autoCapitalize="none" autoCorrect={false} />
    <TextField
      name="unCode"
      label="Code on electronic documents"
      placeholder="e.g. DTN"
      autoCapitalize="characters"
      autoCorrect={false}
    />
  </>
);

// The name, symbol and document code of a unit of the organization's own
export const OWN_UOM_NAME_FIELDS = (
  <>
    <TextField name="name" label="Name" placeholder="e.g. Quintal" autoCapitalize="words" />
    {SYMBOL_FIELDS}
  </>
);

export const DECIMALS_FIELD = (
  <TextField
    name="decimals"
    label="Decimals"
    integer
    placeholder="e.g. 0"
    description={`How many decimals a quantity can have, up to ${MAX_UOM_DECIMALS}. 0 means whole numbers.`}
  />
);

// Returns the two sides of a unit's size: how many of it come to how many of the unit it is sized in
export function sizeFields(baseSymbol: string) {
  return (
    <>
      <TextField name="uomQty" label="This many of the unit" integer positive placeholder="e.g. 1" />
      <TextField name="baseUomQty" label={`Come to this many ${baseSymbol}`} integer positive placeholder="e.g. 100" />
    </>
  );
}
