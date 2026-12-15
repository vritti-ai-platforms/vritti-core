import { Button } from '@vritti/quantum-ui/Button';
import { useContextState } from '@vritti/quantum-ui/ContextBar';
import { DatePicker } from '@vritti/quantum-ui/DatePicker';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useAddStockTransferItem, useUpdateStockTransferItem } from '@/hooks/site/stock-transfers';
import { useSiteId } from '@/hooks/site/useSiteId';
import {
  buildStockTransferItemSchema,
  type StockTransferItemFormData,
  type StockTransferItemRow,
} from '@/schemas/stock-transfers';
import { UomPickerModeValues } from '@/schemas/uom';
import { InventoryItemSelector } from '@/selectors/inventory-item';
import { type ItemUomOption, UomSelector } from '@/selectors/uom';

interface StockTransferItemDialogProps {
  transferId: string;
  item?: StockTransferItemRow;
  onSuccess: () => void;
  onCancel: () => void;
}

// Adds an item the site carries to a draft transfer in one of its units, or changes an item's unit, quantity and
// needed-by date; whole units only where the unit takes no decimals
export const StockTransferItemDialog: React.FC<StockTransferItemDialogProps> = ({
  transferId,
  item,
  onSuccess,
  onCancel,
}) => {
  const siteId = useSiteId();
  const unitPicker = useContextState<ItemUomOption>({});
  const allowDecimal = unitPicker.selectedOption?.additionals.allowDecimal ?? true;
  const form = useForm<StockTransferItemFormData>({
    resolver: (values, context, options) =>
      zodResolver(buildStockTransferItemSchema({ allowDecimal }))(values, context, options),
    defaultValues: item
      ? { inventoryItemId: item.inventoryItemId, uomId: item.uomId, unitQty: item.unitQty, neededBy: item.neededBy }
      : {},
  });
  const inventoryItemId = useWatch({ control: form.control, name: 'inventoryItemId' });
  const addMutation = useAddStockTransferItem({ onSuccess });
  const updateMutation = useUpdateStockTransferItem({ onSuccess });

  const unitField = (
    <UomSelector
      key={inventoryItemId}
      name="uomId"
      label="Unit"
      mode={UomPickerModeValues.ITEM_UNITS}
      inventoryItemId={inventoryItemId}
      disabled={!inventoryItemId}
      selectFirst={!item && !!inventoryItemId}
      context={unitPicker}
    />
  );

  return item ? (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        id: transferId,
        itemId: item.id,
        uomId: data.uomId,
        unitQty: data.unitQty,
        neededBy: data.neededBy || null,
      })}
    >
      <InventoryItemSelector name="inventoryItemId" label="Item" disabled />
      <div className="grid grid-cols-2 gap-4">
        <TextField name="unitQty" label="Quantity" type="number" positive integer={!allowDecimal} />
        {unitField}
      </div>
      <DatePicker name="neededBy" label="Needed By" clearable />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save Item
        </Button>
      </DialogActions>
    </Form>
  ) : (
    <Form
      form={form}
      mutation={addMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        id: transferId,
        inventoryItemId: data.inventoryItemId,
        uomId: data.uomId,
        unitQty: data.unitQty,
        neededBy: data.neededBy || undefined,
      })}
    >
      <InventoryItemSelector
        name="inventoryItemId"
        label="Item"
        mode="atSite"
        siteId={siteId}
        onOptionSelect={() => form.resetField('uomId')}
      />
      <div className="grid grid-cols-2 gap-4">
        <TextField name="unitQty" label="Quantity" type="number" positive integer={!allowDecimal} />
        {unitField}
      </div>
      <DatePicker name="neededBy" label="Needed By" clearable />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add Item
        </Button>
      </DialogActions>
    </Form>
  );
};
