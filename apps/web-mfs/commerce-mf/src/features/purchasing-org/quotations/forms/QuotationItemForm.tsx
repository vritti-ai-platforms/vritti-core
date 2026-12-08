import { Button } from '@vritti/quantum-ui/Button';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useAddQuotationItem, useUpdateQuotationItem } from '@/hooks/purchasing-org/quotations';
import {
  buildQuotationItemSchema,
  type QuotationItemData,
  type QuotationItemFormData,
  type QuotationItemPayload,
} from '@/schemas/quotations';
import { SupplierItemPickerModeValues } from '@/schemas/suppliers';
import { InventoryItemSelector } from '@/selectors/inventory-item';
import { InventoryItemMrpSelector } from '@/selectors/inventory-item-mrp';
import { type PlainSupplierItemOption, SupplierItemSelector } from '@/selectors/supplier-item';
import { UomSelector } from '@/selectors/uom';

interface QuotationItemFormProps {
  quotationId: string;
  supplierId: string;
  currencyCode: CurrencyCode;
  canAddSupplierItems: boolean;
  canAddItemMrps: boolean;
  // Edits this line; without it the form adds a line for an item and unit the quotation does not have yet
  item?: QuotationItemData;
  onSuccess: () => void;
  onCancel: () => void;
}

export const QuotationItemForm: React.FC<QuotationItemFormProps> = ({
  quotationId,
  supplierId,
  currencyCode,
  canAddSupplierItems,
  canAddItemMrps,
  item,
  onSuccess,
  onCancel,
}) => {
  // A new line where the purchasing organization may not add supplier items quotes one of the supplier's items
  const bySupplierItem = !canAddSupplierItems && !item;
  const schema = useMemo(() => buildQuotationItemSchema({ bySupplierItem }), [bySupplierItem]);
  const form = useForm<QuotationItemFormData>({
    resolver: zodResolver(schema),
    defaultValues: item
      ? {
          inventoryItemId: item.inventoryItemId,
          uomId: item.uomId,
          supplierItemCode: item.supplierItemCode ?? '',
          unitPrice: item.unitPrice,
          mrp: item.mrp ?? undefined,
          mrpId: item.mrpId ?? undefined,
          schemeBuyQty: item.schemeBuyQty,
          schemeFreeQty: item.schemeFreeQty,
        }
      : { supplierItemCode: '' },
  });
  // The item scopes the unit choices; the unit names what the price and MRP are per
  const inventoryItemId = useWatch({ control: form.control, name: 'inventoryItemId' });
  const uomId = useWatch({ control: form.control, name: 'uomId' });
  const [unitLabel, setUnitLabel] = useState<string | undefined>(item?.uomSymbol);

  const addMutation = useAddQuotationItem(quotationId, { onSuccess });
  const updateMutation = useUpdateQuotationItem(quotationId, { onSuccess });

  // The schema has already rejected an empty price by the time the form submits
  const toPayload = (data: QuotationItemFormData): QuotationItemPayload => ({
    ...(canAddSupplierItems ? { supplierItemCode: data.supplierItemCode || null } : {}),
    unitPrice: data.unitPrice as QuotationItemPayload['unitPrice'],
    ...(canAddItemMrps
      ? { mrp: data.mrp?.value ? (data.mrp as QuotationItemPayload['unitPrice']) : null }
      : { mrpId: data.mrpId ?? null }),
    schemeBuyQty: data.schemeBuyQty ?? null,
    schemeFreeQty: data.schemeFreeQty ?? null,
  });

  // A picked supplier item is the line's item and unit
  const handleSupplierItemPick = (option: PlainSupplierItemOption) => {
    form.setValue('inventoryItemId', option.additionals.inventoryItemId);
    form.setValue('uomId', option.additionals.uomId);
    setUnitLabel(option.additionals.symbol);
    form.resetField('mrpId');
  };

  // A newly picked item starts without a unit
  const handleItemPick = () => {
    form.resetField('uomId');
    setUnitLabel(undefined);
  };

  const body = (
    <>
      <div className="flex flex-col gap-6">
        <FormSection title="Item">
          {bySupplierItem ? (
            <div className="col-span-2">
              <SupplierItemSelector
                mode={SupplierItemPickerModeValues.PLAIN}
                name="supplierItemId"
                label="Item"
                placeholder="Select one of the supplier's items"
                supplierId={supplierId}
                onOptionSelect={handleSupplierItemPick}
              />
            </div>
          ) : (
            <>
              <div className="col-span-2">
                <InventoryItemSelector
                  name="inventoryItemId"
                  label="Item"
                  placeholder="Select item"
                  disabled={!!item}
                  onOptionSelect={handleItemPick}
                />
              </div>
              <UomSelector
                key={inventoryItemId}
                name="uomId"
                label="Unit"
                placeholder={inventoryItemId ? 'Select unit' : 'Select an item first'}
                disabled={!inventoryItemId || !!item}
                inventoryItemId={inventoryItemId}
                selectFirst={!item && !!inventoryItemId}
                onOptionSelect={(option) => {
                  setUnitLabel(option?.label);
                  form.resetField('mrpId');
                }}
              />
            </>
          )}
          {canAddSupplierItems && (
            <TextField name="supplierItemCode" label="Supplier Code (optional)" placeholder="e.g. SBD-PCM-500" />
          )}
        </FormSection>

        <FormSection title="Price">
          <CurrencyField
            name="unitPrice"
            label={unitLabel ? `Price per ${unitLabel}` : 'Unit Price'}
            currencyCode={currencyCode}
          />
          {canAddItemMrps ? (
            <CurrencyField
              name="mrp"
              label={unitLabel ? `MRP per ${unitLabel} (optional)` : 'MRP (optional)'}
              currencyCode={currencyCode}
            />
          ) : (
            <InventoryItemMrpSelector
              key={`${inventoryItemId}:${uomId}`}
              name="mrpId"
              label={unitLabel ? `MRP per ${unitLabel} (optional)` : 'MRP (optional)'}
              placeholder={uomId ? 'Select MRP' : bySupplierItem ? 'Select an item first' : 'Select a unit first'}
              disabled={!uomId}
              clearable
              inventoryItemId={inventoryItemId}
              uomId={uomId}
              currencyCode={currencyCode}
            />
          )}
        </FormSection>

        <FormSection title="Free Goods Scheme">
          <TextField name="schemeBuyQty" label="Buy Qty" type="number" integer positive placeholder="e.g. 10" />
          <TextField name="schemeFreeQty" label="Free Qty" type="number" integer positive placeholder="e.g. 1" />
        </FormSection>
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          {item ? 'Save Line' : 'Add Line'}
        </Button>
      </DialogActions>
    </>
  );

  return item ? (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ itemId: item.id, data: toPayload(data) })}
    >
      {body}
    </Form>
  ) : (
    <Form
      form={form}
      mutation={addMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({ inventoryItemId: data.inventoryItemId, uomId: data.uomId, ...toPayload(data) })}
    >
      {body}
    </Form>
  );
};
