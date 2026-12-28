import { Button } from '@vritti/quantum-ui/Button';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { minorToMajor } from '@vritti/quantum-ui/money';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useMemo, useState } from 'react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { useBatchUnit } from '@/components/inventory-items/useBatchUnit';
import { pricedByContentField } from '@/components/prices/pricedByContentField';
import { priceScalesSection } from '@/components/suppliers/forms/priceScalesSection';
import { useAddQuotationItem, useUpdateQuotationItem } from '@/hooks/purchasing-org/quotations';
import { enteredUnitPrice, pricedPerSymbol } from '@/schemas/batch-size';
import { InventoryItemMrpPickerModeValues } from '@/schemas/inventory-item-mrp';
import { InventoryItemPickerModeValues } from '@/schemas/inventory-items';
import {
  buildQuotationItemSchema,
  type QuotationItemData,
  type QuotationItemFormData,
  type QuotationItemPayload,
} from '@/schemas/quotations';
import { enteredScales, priceScalesPayload, SupplierItemPickerModeValues } from '@/schemas/suppliers';
import { UomPickerModeValues } from '@/schemas/uom';
import { InventoryItemSelector } from '@/selectors/inventory-item';
import { type InventoryItemMrpOption, InventoryItemMrpSelector } from '@/selectors/inventory-item-mrp';
import { type PlainSupplierItemOption, SupplierItemSelector } from '@/selectors/supplier-item';
import { UomSelector } from '@/selectors/uom';

interface QuotationItemFormProps {
  quotationId: string;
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
          ...enteredUnitPrice(item),
          mrp: item.mrp ?? undefined,
          mrpId: item.mrpId ?? undefined,
          schemeBuyQty: item.schemeBuyQty,
          schemeFreeQty: item.schemeFreeQty,
          scales: enteredScales(item.scales),
        }
      : { supplierItemCode: '', pricedByContent: false, scales: [] },
  });
  const scales = useFieldArray({ control: form.control, name: 'scales', keyName: '_key' });
  // The item scopes the unit choices; the unit names what the price and MRP are per
  const inventoryItemId = useWatch({ control: form.control, name: 'inventoryItemId' });
  const uomId = useWatch({ control: form.control, name: 'uomId' });
  const [unitLabel, setUnitLabel] = useState<string | undefined>(item?.uomSymbol);
  const batchUnit = useBatchUnit(inventoryItemId);
  const pricedByContent = useWatch({ control: form.control, name: 'pricedByContent' });
  const pricedPer = pricedPerSymbol(batchUnit, pricedByContent, unitLabel);
  const priceLabel = pricedPer ? `Price per ${pricedPer}` : 'Unit Price';
  // The supplier item picker stands for the line's item and unit, and the MRP picker for its MRP, so their errors show
  // on them
  const fieldMapping = {
    ...(bySupplierItem ? { inventoryItemId: 'supplierItemId', uomId: 'supplierItemId' } : {}),
    ...(canAddItemMrps ? {} : { mrp: 'mrpId' }),
  };

  const addMutation = useAddQuotationItem(quotationId, { onSuccess });
  const updateMutation = useUpdateQuotationItem(quotationId, { onSuccess });

  // The schema has already rejected an empty price by the time the form submits; the MRP goes as its amount
  const toPayload = (data: QuotationItemFormData): QuotationItemPayload => ({
    ...(canAddSupplierItems ? { supplierItemCode: data.supplierItemCode || null } : {}),
    unitPrice: data.unitPrice as QuotationItemPayload['unitPrice'],
    pricedByContent: data.pricedByContent,
    mrp: data.mrp?.value ? (data.mrp as QuotationItemPayload['unitPrice']) : null,
    schemeBuyQty: data.schemeBuyQty ?? null,
    schemeFreeQty: data.schemeFreeQty ?? null,
    scales: priceScalesPayload(data.scales, currencyCode),
  });

  // A new item or unit starts without an MRP
  const clearMrp = () => {
    form.resetField('mrpId');
    form.resetField('mrp');
  };

  // A picked supplier item is the line's item and unit
  const handleSupplierItemPick = (option: PlainSupplierItemOption) => {
    form.setValue('inventoryItemId', option.additionals.inventoryItemId);
    form.setValue('uomId', option.additionals.uomId);
    setUnitLabel(option.additionals.symbol);
    form.resetField('pricedByContent');
    clearMrp();
  };

  // A newly picked item starts without a unit
  const handleItemPick = () => {
    form.resetField('uomId');
    form.resetField('pricedByContent');
    setUnitLabel(undefined);
    clearMrp();
  };

  // A picked MRP is the amount the line quotes
  const handleMrpPick = (option: InventoryItemMrpOption | null) => {
    if (!option) {
      form.resetField('mrp');
      return;
    }
    const { amount, currencyCode: mrpCurrency } = option.additionals;
    form.setValue('mrp', { currency: mrpCurrency, value: minorToMajor(amount, mrpCurrency) });
  };

  const handleUnitPick = (label: string | undefined) => {
    setUnitLabel(label);
    clearMrp();
  };

  const mrpLabel = unitLabel ? `MRP per ${unitLabel} (optional)` : 'MRP (optional)';

  const body = (
    <>
      <div className="flex flex-col gap-6">
        <FormSection title="Item">
          {bySupplierItem ? (
            <div className="col-span-2">
              <SupplierItemSelector
                mode={SupplierItemPickerModeValues.QUOTATION}
                name="supplierItemId"
                label="Item"
                placeholder="Select one of the supplier's items"
                quotationId={quotationId}
                onOptionSelect={handleSupplierItemPick}
              />
            </div>
          ) : (
            <>
              <div className="col-span-2">
                {item ? (
                  <InventoryItemSelector name="inventoryItemId" label="Item" placeholder="Select item" disabled />
                ) : (
                  <InventoryItemSelector
                    mode={InventoryItemPickerModeValues.QUOTATION}
                    name="inventoryItemId"
                    label="Item"
                    placeholder="Select item"
                    quotationId={quotationId}
                    onOptionSelect={handleItemPick}
                  />
                )}
              </div>
              {item || !inventoryItemId ? (
                <UomSelector
                  name="uomId"
                  label="Unit"
                  placeholder={inventoryItemId ? 'Select unit' : 'Select an item first'}
                  disabled
                />
              ) : (
                <UomSelector
                  key={inventoryItemId}
                  mode={UomPickerModeValues.QUOTATION}
                  name="uomId"
                  label="Unit"
                  placeholder="Select unit"
                  quotationId={quotationId}
                  inventoryItemId={inventoryItemId}
                  selectFirst
                  onOptionSelect={(option) => handleUnitPick(option?.label)}
                />
              )}
            </>
          )}
          {canAddSupplierItems && (
            <TextField name="supplierItemCode" label="Supplier Code" placeholder="e.g. SBD-PCM-500" />
          )}
        </FormSection>

        <FormSection title="Price">
          {batchUnit && <div className="col-span-2">{pricedByContentField(batchUnit)}</div>}
          <CurrencyField name="unitPrice" label={priceLabel} currencyCode={currencyCode} />
          {canAddItemMrps ? (
            <CurrencyField name="mrp" label={mrpLabel} currencyCode={currencyCode} />
          ) : item || !inventoryItemId || !uomId ? (
            <InventoryItemMrpSelector
              key={`${inventoryItemId}:${uomId}`}
              name="mrpId"
              label={mrpLabel}
              placeholder={uomId ? 'Select MRP' : bySupplierItem ? 'Select an item first' : 'Select a unit first'}
              disabled={!uomId}
              clearable
              inventoryItemId={inventoryItemId}
              uomId={uomId}
              currencyCode={currencyCode}
              onOptionSelect={handleMrpPick}
            />
          ) : (
            <InventoryItemMrpSelector
              key={`${inventoryItemId}:${uomId}`}
              mode={InventoryItemMrpPickerModeValues.QUOTATION}
              name="mrpId"
              label={mrpLabel}
              placeholder="Select MRP"
              clearable
              quotationId={quotationId}
              inventoryItemId={inventoryItemId}
              uomId={uomId}
              onOptionSelect={handleMrpPick}
            />
          )}
        </FormSection>

        {priceScalesSection({
          rows: scales.fields,
          onAdd: () => scales.append({ fromQty: null, unitPrice: undefined }),
          onRemove: scales.remove,
          currencyCode,
          priceLabel,
        })}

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
      fieldMapping={fieldMapping}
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
      fieldMapping={fieldMapping}
      transformSubmit={(data) => ({ inventoryItemId: data.inventoryItemId, uomId: data.uomId, ...toPayload(data) })}
    >
      {body}
    </Form>
  );
};
