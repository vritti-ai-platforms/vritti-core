import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useAddOrderPackageMaterial } from '@/hooks/site/orders';
import { useSiteId } from '@/hooks/site/useSiteId';
import { InventoryItemTypeValues } from '@/schemas/inventory-items';
import {
  type AddOrderPackageMaterialFormData,
  addOrderPackageMaterialSchema,
  type OrderPackage,
} from '@/schemas/orders';
import { InventoryItemSelector } from '@/selectors/inventory-item';

interface AddPackageMaterialDialogProps {
  orderId: string;
  pkg: OrderPackage;
  onSuccess: () => void;
  onCancel: () => void;
}

// Puts packaging material into a package, taking it out of stock now; an item the package already uses gets more
export const AddPackageMaterialDialog: React.FC<AddPackageMaterialDialogProps> = ({
  orderId,
  pkg,
  onSuccess,
  onCancel,
}) => {
  const siteId = useSiteId();
  const [unit, setUnit] = useState<{ symbol: string; allowDecimal: boolean } | null>(null);
  const form = useForm<AddOrderPackageMaterialFormData>({
    resolver: zodResolver(addOrderPackageMaterialSchema),
    defaultValues: { quantity: 1 },
  });
  const addMutation = useAddOrderPackageMaterial({ onSuccess });

  return (
    <Form
      form={form}
      mutation={addMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: orderId, packageId: pkg.id, ...data })}
    >
      <InventoryItemSelector
        name="inventoryItemId"
        label="Packaging Item"
        placeholder="Select packaging item"
        types={[InventoryItemTypeValues.PACKAGING]}
        stockAtSiteId={siteId}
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
        endAdornment={unit?.symbol}
        description="In the item's stock unit. It leaves stock now."
      />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add Material
        </Button>
      </DialogActions>
    </Form>
  );
};
