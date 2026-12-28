import { Switch } from '@vritti/quantum-ui/Switch';
import { type UnitByBatch, UomSizeKindValues } from '@/schemas/batch-size';

// Returns the switch that makes an entered price one of what the goods hold, as a Form child; nothing for an item with
// no unit measuring its content
export function pricedByContentField(
  unit: UnitByBatch | null | undefined,
  { disabled = false, disabledTip }: { disabled?: boolean; disabledTip?: string } = {},
) {
  if (unit?.sizeKind !== UomSizeKindValues.CONTENT_BY_BATCH) return null;
  return (
    <Switch
      name="pricedByContent"
      label={`Price per ${unit.symbol}`}
      description="The price is for what the goods hold, not for the goods themselves"
      disabled={disabled}
      disabledTip={disabledTip}
    />
  );
}
