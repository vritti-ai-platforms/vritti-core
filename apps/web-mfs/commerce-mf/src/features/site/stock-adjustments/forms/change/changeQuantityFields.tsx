import type { ContextStateInstance } from '@vritti/quantum-ui/ContextBar';
import { TextField } from '@vritti/quantum-ui/TextField';
import type { ChangeQuantityRules } from '@/schemas/stock-adjustments';
import { UomPickerModeValues } from '@/schemas/uom';
import { type ItemUomOption, UomSelector } from '@/selectors/uom';

interface ChangeQuantityFieldsOptions {
  inventoryItemId: string;
  rules: ChangeQuantityRules;
  // The pieces entered; none moving leaves only the weight to change
  pieces: number | undefined;
  unitPicker: ContextStateInstance<ItemUomOption>;
  // A serial-tracked item stays in its stock unit
  unitLocked: boolean;
}

// Returns the quantity of a change line with its unit, as Form children: stock counted in pieces and entered in another
// unit takes its pieces, and a quantity only when no piece moves
export function changeQuantityFields({
  inventoryItemId,
  rules,
  pieces,
  unitPicker,
  unitLocked,
}: ChangeQuantityFieldsOptions) {
  const { isCorrection, decimals, maxQty, maxPieces, byPieces } = rules;
  const quantityField = (label: string) => (
    <TextField
      name="uomQty"
      label={label}
      type="number"
      positive={!isCorrection}
      nonZero
      decimals={decimals}
      max={isCorrection ? undefined : maxQty}
    />
  );
  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        {byPieces ? (
          <TextField
            name="pieces"
            label="Pieces"
            type="number"
            integer
            min={isCorrection ? undefined : 0}
            max={isCorrection ? undefined : maxPieces}
          />
        ) : (
          quantityField('Quantity')
        )}
        <UomSelector
          name="uomId"
          label="Unit"
          mode={UomPickerModeValues.ITEM_UNITS}
          inventoryItemId={inventoryItemId}
          disabled={unitLocked}
          context={unitPicker}
        />
      </div>
      {byPieces && pieces === 0 && quantityField('Weight Change')}
      {byPieces && (
        <p className="text-xs text-muted-foreground">Enter 0 pieces to change the weight without moving a piece.</p>
      )}
      {isCorrection && !unitLocked && (
        <p className="text-xs text-muted-foreground">Positive quantity adds to the quant; negative deducts.</p>
      )}
    </>
  );
}
