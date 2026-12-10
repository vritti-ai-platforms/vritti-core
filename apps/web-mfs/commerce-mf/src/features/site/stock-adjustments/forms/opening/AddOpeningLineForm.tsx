import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useAddOpeningStockAdjustmentLine } from '@/hooks/site/stock-adjustments';
import { LocationRoleValues } from '@/schemas/locations';
import {
  type AddOpeningStockLineFormData,
  addOpeningStockLineSchema,
  type InventoryTracking,
} from '@/schemas/stock-adjustments';
import { UomPickerModeValues } from '@/schemas/uom';
import { LocationSelector } from '@/selectors/location';
import { UomSelector } from '@/selectors/uom';

interface AddOpeningLineFormProps {
  adjustmentId: string;
  inventoryItemId: string;
  primaryUomId: string;
  stockAdjustmentLotId: string | null;
  tracking: InventoryTracking;
  onSuccess: () => void;
  onCancel: () => void;
}

export const AddOpeningLineForm = ({
  adjustmentId,
  inventoryItemId,
  primaryUomId,
  stockAdjustmentLotId,
  tracking,
  onSuccess,
  onCancel,
}: AddOpeningLineFormProps) => {
  const isItem = tracking === 'SERIAL' || tracking === 'LOT_SERIAL';
  const [allowDecimal, setAllowDecimal] = useState(true);
  // Serial-tracked items are restricted to the primary UOM at the BE; we submit it directly.

  const form = useForm<AddOpeningStockLineFormData>({
    resolver: zodResolver(addOpeningStockLineSchema),
    defaultValues: {
      stockAdjustmentLotId: stockAdjustmentLotId ?? undefined,
      uomId: primaryUomId,
      // For tracking='SERIAL', quantity is derived from serials count — start at 0 (server will refresh).
      uomQty: 0,
    },
  });

  const mutation = useAddOpeningStockAdjustmentLine(adjustmentId, { onSuccess });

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
        uomQty: data.uomQty,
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
        <TextField name="uomQty" label="Quantity" type="number" positive integer={isItem || !allowDecimal} />
        <UomSelector
          name="uomId"
          label="Unit"
          mode={UomPickerModeValues.ITEM_UNITS}
          inventoryItemId={inventoryItemId}
          disabled={isItem}
          onOptionSelect={(option) => setAllowDecimal(option?.additionals.allowDecimal ?? true)}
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
