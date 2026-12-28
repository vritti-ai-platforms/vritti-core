import { TextField } from '@vritti/quantum-ui/TextField';
import { type BatchUnit, usualSizeText } from '@/schemas/batch-size';

// Returns the two measures of a batch beside each other with the usual size under them, as Form children; nothing for
// an item whose sizes are all fixed
export function batchSizeFields(unit: BatchUnit | null | undefined, name: string = 'size') {
  if (!unit) return null;
  return (
    <div className="flex flex-col gap-1">
      <div className="grid grid-cols-2 gap-3">
        <TextField
          name={`${name}.uomQty`}
          label={`Measured in ${unit.symbol}`}
          type="number"
          positive
          decimals={unit.decimals}
          placeholder={`e.g. ${unit.uomQty}`}
        />
        <TextField
          name={`${name}.primaryUomQty`}
          label={`Measured in ${unit.primarySymbol}`}
          type="number"
          positive
          decimals={unit.primaryDecimals}
          placeholder={`e.g. ${unit.primaryUomQty}`}
        />
      </div>
      <p className="text-sm text-muted-foreground">{usualSizeText(unit)}</p>
    </div>
  );
}
