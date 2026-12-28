import { Button } from '@vritti/quantum-ui/Button';
import { useContextState } from '@vritti/quantum-ui/ContextBar';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import { useForm } from 'react-hook-form';
import { useBatchUnit } from '@/components/inventory-items/useBatchUnit';
import { useUpdateOpeningStockAdjustmentLine } from '@/hooks/site/stock-adjustments';
import { asksForPieces } from '@/schemas/batch-size';
import { LocationRoleValues } from '@/schemas/locations';
import {
  buildOpeningStockLineSchema,
  type InventoryTracking,
  type OpeningStockLineFormData,
  type StockAdjustmentLineData,
} from '@/schemas/stock-adjustments';
import { UomPickerModeValues } from '@/schemas/uom';
import { LocationSelector } from '@/selectors/location';
import { type ItemUomOption, UomSelector } from '@/selectors/uom';

interface EditOpeningLineFormProps {
  adjustmentId: string;
  inventoryItemId: string;
  line: StockAdjustmentLineData;
  tracking: InventoryTracking;
  onSuccess: () => void;
  onCancel: () => void;
}

export const EditOpeningLineForm = ({
  adjustmentId,
  inventoryItemId,
  line,
  tracking,
  onSuccess,
  onCancel,
}: EditOpeningLineFormProps) => {
  const isItem = tracking === 'SERIAL' || tracking === 'LOT_SERIAL';

  // The picked unit, whose decimals the quantity keeps to
  const unitPicker = useContextState<ItemUomOption>({});
  const decimals = unitPicker.selectedOption?.additionals.decimals;
  const batchUnit = useBatchUnit(inventoryItemId);
  const byPieces = asksForPieces(batchUnit, unitPicker.selectedOption?.value);

  const form = useForm<OpeningStockLineFormData>({
    resolver: zodResolver(buildOpeningStockLineSchema({ decimals, byPieces })),
    defaultValues: {
      stockAdjustmentLotId: line.stockAdjustmentLotId ?? undefined,
      locationId: line.locationId ?? '',
      uomId: line.uomId,
      uomQty: line.uomQty,
      pieces: line.packQty ?? undefined,
    },
  });

  const mutation = useUpdateOpeningStockAdjustmentLine(adjustmentId, line.id, { onSuccess });

  return (
    <Form
      form={form}
      mutation={mutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        locationId: data.locationId,
        ...(byPieces ? { pieces: data.pieces } : { uomQty: data.uomQty }),
        ...(isItem ? {} : { uomId: data.uomId }),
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
        <Button type="submit" loadingText="Saving...">
          Save
        </Button>
      </DialogActions>
    </Form>
  );
};
