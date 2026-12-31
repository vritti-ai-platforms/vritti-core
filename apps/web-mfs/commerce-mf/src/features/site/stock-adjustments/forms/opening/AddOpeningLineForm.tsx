import { Button } from '@vritti/quantum-ui/Button';
import { useContextState } from '@vritti/quantum-ui/ContextBar';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import { useForm } from 'react-hook-form';
import { useBatchUnit } from '@/components/inventory-items/useBatchUnit';
import { useAddOpeningStockAdjustmentLine } from '@/hooks/site/stock-adjustments';
import { asksForPieces } from '@/schemas/batch-size';
import { LocationRoleValues } from '@/schemas/locations';
import {
  buildOpeningStockLineSchema,
  type InventoryTracking,
  type OpeningStockLineFormData,
} from '@/schemas/stock-adjustments';
import { UomPickerModeValues } from '@/schemas/uom';
import { LocationSelector } from '@/selectors/location';
import { type ItemUomOption, UomSelector } from '@/selectors/uom';

interface AddOpeningLineFormProps {
  adjustmentId: string;
  inventoryItemId: string;
  defaultUomId: string;
  stockAdjustmentLotId: string | null;
  tracking: InventoryTracking;
  onSuccess: (lineId: string) => void;
  onCancel: () => void;
}

export const AddOpeningLineForm = ({
  adjustmentId,
  inventoryItemId,
  defaultUomId,
  stockAdjustmentLotId,
  tracking,
  onSuccess,
  onCancel,
}: AddOpeningLineFormProps) => {
  const isItem = tracking === 'SERIAL' || tracking === 'LOT_SERIAL';
  // The picked unit, whose decimals the quantity keeps to
  const unitPicker = useContextState<ItemUomOption>({});
  const decimals = unitPicker.selectedOption?.additionals.decimals;
  // Serial-tracked items are restricted to the primary UOM at the BE; we submit it directly.

  const batchUnit = useBatchUnit(inventoryItemId);
  const byPieces = asksForPieces(batchUnit, unitPicker.selectedOption?.value);

  const form = useForm<OpeningStockLineFormData>({
    resolver: zodResolver(buildOpeningStockLineSchema({ decimals, byPieces })),
    defaultValues: {
      stockAdjustmentLotId: stockAdjustmentLotId ?? undefined,
      uomId: defaultUomId,
      // For tracking='SERIAL', quantity is derived from serials count — start at 0 (server will refresh).
      uomQty: 0,
    },
  });

  const mutation = useAddOpeningStockAdjustmentLine(adjustmentId, { onSuccess: (line) => onSuccess(line.id) });

  return (
    <Form
      form={form}
      mutation={mutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        stockAdjustmentLotId: stockAdjustmentLotId ?? undefined,
        locationId: data.locationId,
        uomId: data.uomId,
        ...(byPieces ? { pieces: data.pieces } : { uomQty: data.uomQty }),
      })}
    >
      <LocationSelector
        name="locationId"
        label="Location"
        placeholder="Select location"
        roles={[LocationRoleValues.STORAGE, LocationRoleValues.RESERVED_STORAGE]}
        inventoryItemId={inventoryItemId}
      />
      <div className="grid grid-cols-2 gap-4">
        {byPieces ? (
          <TextField name="pieces" label="Pieces" type="number" positive integer />
        ) : (
          <TextField name="uomQty" label="Quantity" type="number" positive decimals={isItem ? 0 : decimals} />
        )}
        <UomSelector
          name="uomId"
          label="Unit"
          mode={UomPickerModeValues.ITEM_UNITS}
          inventoryItemId={inventoryItemId}
          disabled={isItem}
          context={unitPicker}
        />
      </div>

      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit">Add Line</Button>
      </DialogActions>
    </Form>
  );
};
