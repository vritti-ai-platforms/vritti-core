import { Button } from '@vritti/quantum-ui/Button';
import { useContextState } from '@vritti/quantum-ui/ContextBar';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useAddPackagingTypeItem } from '@/hooks/organization/packaging-types';
import { InventoryItemTypeValues } from '@/schemas/inventory-items';
import { type AddPackagingTypeItemFormData, buildAddPackagingTypeItemSchema } from '@/schemas/packaging-types';
import { type InventoryItemOption, InventoryItemSelector } from '@/selectors/inventory-item';

interface AddPackagingTypeItemDialogProps {
  packagingTypeId: string;
  onSuccess: () => void;
  onCancel: () => void;
}

export const AddPackagingTypeItemDialog: React.FC<AddPackagingTypeItemDialogProps> = ({
  packagingTypeId,
  onSuccess,
  onCancel,
}) => {
  // The picked item, whose stock unit the quantity is in
  const itemPicker = useContextState<InventoryItemOption>({});
  const unit = itemPicker.selectedOption?.additionals;
  const form = useForm<AddPackagingTypeItemFormData>({
    resolver: zodResolver(buildAddPackagingTypeItemSchema({ decimals: unit?.decimals })),
  });
  const addMutation = useAddPackagingTypeItem(packagingTypeId, { onSuccess });

  return (
    <Form form={form} mutation={addMutation} resetOnSuccess onCancel={onCancel}>
      <InventoryItemSelector
        name="inventoryItemId"
        label="Packaging Item"
        placeholder="Select packaging item"
        types={[InventoryItemTypeValues.PACKAGING]}
        description="Inventory items of type Packaging. Serial-tracked items can't be used."
        context={itemPicker}
      />
      <TextField
        name="quantity"
        label="Quantity"
        type="number"
        positive
        decimals={unit?.decimals}
        placeholder="e.g. 1"
        endAdornment={unit?.uomSymbol}
        description="How much one package uses, in the item's stock unit."
      />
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
