import { Button } from '@vritti/quantum-ui/Button';
import { useContextState } from '@vritti/quantum-ui/ContextBar';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { ISOCountrySelector } from '@vritti/quantum-ui/selects/iso-country';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useAddSupplierItem } from '@/hooks/organization/suppliers';
import { type AddSupplierItemFormData, buildAddSupplierItemSchema } from '@/schemas/suppliers';
import { UomPickerModeValues } from '@/schemas/uom';
import { InventoryItemSelector } from '@/selectors/inventory-item';
import { type UomOption, UomSelector } from '@/selectors/uom';

interface AddSupplierItemDialogProps {
  supplierId: string;
  // One of our own sites ships our items under our own names: no supplier code or name
  isInternal: boolean;
  onSuccess: () => void;
  onCancel: () => void;
}

export const AddSupplierItemDialog: React.FC<AddSupplierItemDialogProps> = ({
  supplierId,
  isInternal,
  onSuccess,
  onCancel,
}) => {
  // The picked unit, whose decimals the quantity keeps to
  const unitPicker = useContextState<UomOption>({});
  const decimals = unitPicker.selectedOption?.additionals.decimals;
  const form = useForm<AddSupplierItemFormData>({
    resolver: zodResolver(buildAddSupplierItemSchema({ decimals })),
    defaultValues: {
      supplierItemCode: '',
      supplierItemName: '',
    },
  });

  const addMutation = useAddSupplierItem(supplierId, { onSuccess });
  const inventoryItemId = useWatch({ control: form.control, name: 'inventoryItemId' });

  return (
    <Form
      form={form}
      mutation={addMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        inventoryItemId: data.inventoryItemId,
        supplierItemCode: isInternal ? null : data.supplierItemCode,
        supplierItemName: isInternal || !data.supplierItemName ? null : data.supplierItemName,
        originCountryCode: data.originCountryCode ?? null,
        uomId: data.uomId,
        minOrderQuantity: data.minOrderQuantity,
        defaultLeadTimeDays: data.defaultLeadTimeDays,
      })}
    >
      <div className="space-y-6">
        <FormSection title="Item">
          <div className="col-span-2">
            <InventoryItemSelector
              name="inventoryItemId"
              label="Inventory Item"
              placeholder="Select item"
              onOptionSelect={() => form.resetField('uomId')}
              newForSupplierId={supplierId}
            />
          </div>
          {inventoryItemId ? (
            <UomSelector
              key={inventoryItemId}
              mode={UomPickerModeValues.NEW_SUPPLIER_UNITS}
              name="uomId"
              label="Unit of Measure"
              placeholder="Select unit"
              inventoryItemId={inventoryItemId}
              supplierId={supplierId}
              context={unitPicker}
            />
          ) : (
            <UomSelector name="uomId" label="Unit of Measure" placeholder="Select inventory item first" disabled />
          )}
          {!isInternal && (
            <TextField
              name="supplierItemCode"
              label="Supplier Item Code"
              description="The supplier's own code for this item"
            />
          )}
          {!isInternal && (
            <TextField
              name="supplierItemName"
              label="Supplier Item Name"
              placeholder="e.g. Vanilla Powder TC 0720 500g"
              description="Printed on purchase orders instead of the item's name"
            />
          )}
        </FormSection>

        <FormSection title="Ordering Terms">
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
        </FormSection>
      </div>
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add Item
        </Button>
      </DialogActions>
    </Form>
  );
};
