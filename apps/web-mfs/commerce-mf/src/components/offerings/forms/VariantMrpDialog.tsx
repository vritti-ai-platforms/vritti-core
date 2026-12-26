import { Button } from '@vritti/quantum-ui/Button';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { useWorkspaceCurrency } from '@vritti/quantum-ui/hooks';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { InventoryItemMrpPickerModeValues } from '@/schemas/inventory-item-mrp';
import { type OfferingVariantData, type VariantMrpFormData, variantMrpSchema } from '@/schemas/offerings';
import { InventoryItemMrpSelector } from '@/selectors/inventory-item-mrp';
import type { UseUpdateOfferingVariant } from '../types';

interface VariantMrpDialogProps {
  useUpdate: UseUpdateOfferingVariant;
  variant: OfferingVariantData;
  onSuccess: () => void;
  onCancel: () => void;
}

// Sets the MRP a variant is sold under. A variant made of one item takes one of that item's MRPs, and its MRP for a
// sales unit is worked out from it; a variant made of several items has its MRP entered. Left empty, it has none
export const VariantMrpDialog: React.FC<VariantMrpDialogProps> = ({ useUpdate, variant, onSuccess, onCancel }) => {
  const workspaceCurrency = useWorkspaceCurrency();
  const fromItem = variant.bomLineCount === 1;
  const form = useForm<VariantMrpFormData>({
    resolver: zodResolver(variantMrpSchema),
    defaultValues: {
      ...(variant.inventoryItemMrpId ? { inventoryItemMrpId: variant.inventoryItemMrpId } : {}),
      ...(!fromItem && variant.mrp ? { mrp: variant.mrp } : {}),
    },
  });
  const updateMutation = useUpdate({ onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        id: variant.id,
        data: fromItem
          ? { inventoryItemMrpId: data.inventoryItemMrpId ? data.inventoryItemMrpId : null }
          : { mrp: data.mrp ? data.mrp : null },
      })}
    >
      {fromItem ? (
        <InventoryItemMrpSelector
          name="inventoryItemMrpId"
          mode={InventoryItemMrpPickerModeValues.VARIANT}
          variantId={variant.id}
          label="Item MRP"
          placeholder="No MRP"
          clearable
        />
      ) : (
        <CurrencyField name="mrp" label="MRP" defaultCurrencyCode={workspaceCurrency} />
      )}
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
