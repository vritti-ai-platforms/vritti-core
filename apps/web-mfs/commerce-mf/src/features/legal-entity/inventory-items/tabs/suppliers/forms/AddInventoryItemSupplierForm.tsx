import { Button } from '@vritti/quantum-ui/Button';
import { useContextState } from '@vritti/quantum-ui/ContextBar';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useAddInventoryItemSupplier } from '@/hooks/legal-entity/inventory-items';
import {
  type AddInventoryItemSupplierFormData,
  buildAddInventoryItemSupplierSchema,
  SupplierPickerModeValues,
} from '@/schemas/suppliers';
import { UomPickerModeValues } from '@/schemas/uom';
import { SupplierSelector } from '@/selectors/supplier';
import { type UomOption, UomSelector } from '@/selectors/uom';

interface AddInventoryItemSupplierFormProps {
  inventoryItemId: string;
  onSuccess: () => void;
  onCancel: () => void;
}

// Sets the item up as one of a supplier's items: the unit it sells it in, its ordering terms and the sites buying it
export const AddInventoryItemSupplierForm: React.FC<AddInventoryItemSupplierFormProps> = ({
  inventoryItemId,
  onSuccess,
  onCancel,
}) => {
  // The picked unit, whose decimals the quantity keeps to
  const unitPicker = useContextState<UomOption>({});
  const decimals = unitPicker.selectedOption?.additionals.decimals;
  const form = useForm<AddInventoryItemSupplierFormData>({
    resolver: zodResolver(buildAddInventoryItemSupplierSchema({ decimals })),
    defaultValues: {
      supplierItemCode: '',
      supplierItemName: '',
    },
  });

  const addMutation = useAddInventoryItemSupplier(inventoryItemId, { onSuccess });
  const supplierId = useWatch({ control: form.control, name: 'supplierId' });

  return (
    <Form
      form={form}
      mutation={addMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        supplierId: data.supplierId,
        supplierItemCode: data.supplierItemCode,
        supplierItemName: data.supplierItemName ? data.supplierItemName : null,
        uomId: data.uomId,
        minOrderQuantity: data.minOrderQuantity,
        defaultLeadTimeDays: data.defaultLeadTimeDays,
      })}
    >
      <div className="space-y-6">
        <FormSection title="Supplier">
          <div className="col-span-2">
            <SupplierSelector
              name="supplierId"
              mode={SupplierPickerModeValues.NEW_ITEM_SUPPLIER}
              onOptionSelect={() => {
                form.resetField('uomId');
              }}
            />
          </div>
          {supplierId ? (
            <UomSelector
              key={supplierId}
              mode={UomPickerModeValues.NEW_SUPPLIER_UNITS}
              name="uomId"
              label="Unit of Measure"
              placeholder="Select unit"
              inventoryItemId={inventoryItemId}
              supplierId={supplierId}
              context={unitPicker}
            />
          ) : (
            <UomSelector name="uomId" label="Unit of Measure" placeholder="Select supplier first" disabled />
          )}
          <TextField
            name="supplierItemCode"
            label="Supplier Item Code"
            description="The supplier's own code for this item"
          />
          <TextField
            name="supplierItemName"
            label="Supplier Item Name"
            placeholder="e.g. Vanilla Powder TC 0720 500g"
            description="Printed on purchase orders instead of the item's name"
          />
        </FormSection>

        <FormSection title="Ordering Terms">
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
            description="0 is the same day as the order; every purchasing org follows it unless it sets its own"
          />
        </FormSection>
      </div>
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add Supplier
        </Button>
      </DialogActions>
    </Form>
  );
};
