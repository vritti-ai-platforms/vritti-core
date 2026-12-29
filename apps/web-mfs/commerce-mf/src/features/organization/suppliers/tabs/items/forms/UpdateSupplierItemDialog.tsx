import { Button } from '@vritti/quantum-ui/Button';
import { useContextState } from '@vritti/quantum-ui/ContextBar';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { ISOCountrySelector } from '@vritti/quantum-ui/selects/iso-country';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useUpdateSupplierItem } from '@/hooks/organization/suppliers';
import {
  buildUpdateSupplierItemSchema,
  type SupplierItemTableRow,
  type UpdateSupplierItemFormData,
} from '@/schemas/suppliers';
import { UomPickerModeValues } from '@/schemas/uom';
import { InventoryItemSelector } from '@/selectors/inventory-item';
import { type UomOption, UomSelector } from '@/selectors/uom';

interface UpdateSupplierItemDialogProps {
  supplierId: string;
  // One of our own sites ships our items under our own names: no supplier code or name
  isInternal: boolean;
  item: SupplierItemTableRow;
  // The item's prices are per its unit, so the unit is fixed once it is priced
  unitLocked?: boolean;
  onSuccess: () => void;
  onCancel: () => void;
}

export const UpdateSupplierItemDialog: React.FC<UpdateSupplierItemDialogProps> = ({
  supplierId,
  isInternal,
  item,
  unitLocked = false,
  onSuccess,
  onCancel,
}) => {
  // The picked unit, whose decimals the quantity keeps to
  const unitPicker = useContextState<UomOption>({});
  const decimals = unitPicker.selectedOption?.additionals.decimals;
  const form = useForm<UpdateSupplierItemFormData>({
    resolver: zodResolver(buildUpdateSupplierItemSchema({ decimals })),
    defaultValues: {
      supplierItemCode: item.supplierItemCode ?? '',
      supplierItemName: item.supplierItemName ?? '',
      originCountryCode: item.originCountryCode ?? undefined,
      uomId: item.uomId,
      minOrderQuantity: item.minOrderQuantity ?? undefined,
      defaultLeadTimeDays: item.defaultLeadTimeDays ?? undefined,
    },
  });

  const updateMutation = useUpdateSupplierItem(supplierId, { onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        itemId: item.id,
        data: {
          supplierItemCode: isInternal || !data.supplierItemCode ? null : data.supplierItemCode,
          supplierItemName: isInternal || !data.supplierItemName ? null : data.supplierItemName,
          originCountryCode: data.originCountryCode ?? null,
          uomId: data.uomId,
          minOrderQuantity: data.minOrderQuantity ?? null,
          defaultLeadTimeDays: data.defaultLeadTimeDays ?? null,
        },
      })}
    >
      <InventoryItemSelector label="Inventory Item" value={item.inventoryItemId} disabled />
      <UomSelector
        name="uomId"
        label="Unit of Measure"
        placeholder="Select unit"
        mode={UomPickerModeValues.NEW_SUPPLIER_UNITS}
        inventoryItemId={item.inventoryItemId}
        supplierId={supplierId}
        supplierItemId={item.id}
        disabled={unitLocked}
        context={unitPicker}
      />
      {!isInternal && (
        <TextField name="supplierItemCode" label="Supplier Item Code" placeholder="Supplier's code for this item" />
      )}
      {!isInternal && (
        <TextField
          name="supplierItemName"
          label="Supplier Item Name"
          placeholder="e.g. Vanilla Powder TC 0720 500g"
          description="Printed on purchase orders instead of the item's name"
        />
      )}
      {!isInternal && (
        <ISOCountrySelector
          name="originCountryCode"
          label="Made In"
          description="Import duty can depend on it"
          clearable
        />
      )}
      <TextField
        name="minOrderQuantity"
        label="Min Order Qty"
        type="number"
        positive
        decimals={decimals}
        placeholder="e.g. 10"
        description="The least the supplier sells per order, in this unit"
      />
      <TextField
        name="defaultLeadTimeDays"
        label="Default Lead Time (days)"
        type="number"
        integer
        min={0}
        max={365}
        placeholder="e.g. 5"
        description="0 is the same day as the order; every site follows it unless the site sets its own"
      />
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save Changes
        </Button>
      </DialogActions>
    </Form>
  );
};
