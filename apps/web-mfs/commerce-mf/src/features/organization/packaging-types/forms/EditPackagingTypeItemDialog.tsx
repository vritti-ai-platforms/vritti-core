import { Button } from '@vritti/quantum-ui/Button';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useUpdatePackagingTypeItem } from '@/hooks/organization/packaging-types';
import {
  buildUpdatePackagingTypeItemSchema,
  type PackagingTypeItemData,
  type UpdatePackagingTypeItemFormData,
} from '@/schemas/packaging-types';

interface EditPackagingTypeItemDialogProps {
  packagingTypeId: string;
  item: PackagingTypeItemData;
  onSuccess: () => void;
  onCancel: () => void;
}

export const EditPackagingTypeItemDialog: React.FC<EditPackagingTypeItemDialogProps> = ({
  packagingTypeId,
  item,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<UpdatePackagingTypeItemFormData>({
    resolver: zodResolver(buildUpdatePackagingTypeItemSchema({ decimals: item.uomDecimals })),
    defaultValues: { quantity: item.quantity },
  });

  const updateMutation = useUpdatePackagingTypeItem(packagingTypeId, { onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ itemId: item.id, ...data })}
    >
      <DetailField label="Packaging Item" type="string" value={item.inventoryItemName} />
      <TextField
        name="quantity"
        label="Quantity"
        type="number"
        positive
        decimals={item.uomDecimals}
        endAdornment={item.uomSymbol}
        description="How much one package uses, in the item's stock unit."
      />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save Changes
        </Button>
      </DialogActions>
    </Form>
  );
};
