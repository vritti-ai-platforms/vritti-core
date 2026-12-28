import { Select } from '@vritti/quantum-ui/Select';
import { TextField } from '@vritti/quantum-ui/TextField';
import { UOM_SIZE_KIND_OPTIONS, type UomSizeKind, UomSizeKindValues } from '@/schemas/batch-size';
import { type InventoryTracking, InventoryTrackingValues } from '@/schemas/inventory-items';

// Returns how a unit's size behaves and, when it is measured on every batch, how far one may be from the usual, as Form
// children; only an item tracked by lot has batches to measure
export function sizeKindFields(sizeKind: UomSizeKind, tracking: InventoryTracking) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Select
        name="sizeKind"
        label="Size"
        options={UOM_SIZE_KIND_OPTIONS}
        disabled={tracking !== InventoryTrackingValues.LOT}
        disabledTip="Only an item tracked by lot can have a size that differs by batch."
      />
      {sizeKind !== UomSizeKindValues.FIXED && (
        <TextField
          name="tolerancePercent"
          label="Allowed Difference (%)"
          type="number"
          decimals={2}
          min={0}
          max={100}
          placeholder="Any"
        />
      )}
    </div>
  );
}
