import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useAddPackagingTypeItem } from '@/hooks/organization/packaging-types';
import { InventoryItemTypeValues } from '@/schemas/inventory-items';
import { type AddPackagingTypeItemFormData, addPackagingTypeItemSchema } from '@/schemas/packaging-types';
import { InventoryItemSelector } from '@/selectors/inventory-item';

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
  const [unit, setUnit] = useState<{ symbol: string; allowDecimal: boolean } | null>(null);
  const form = useForm<AddPackagingTypeItemFormData>({
    resolver: zodResolver(addPackagingTypeItemSchema),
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
        onOptionSelect={(option) =>
          setUnit(
            option ? { symbol: option.additionals.uomSymbol, allowDecimal: option.additionals.allowDecimal } : null,
          )
        }
      />
      <TextField
        name="quantity"
        label="Quantity"
        type="number"
        positive
        integer={unit ? !unit.allowDecimal : false}
        step="0.001"
        placeholder="e.g. 1"
        endAdornment={unit?.symbol}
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
