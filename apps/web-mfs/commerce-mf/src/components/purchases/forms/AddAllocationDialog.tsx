import { Button } from '@vritti/quantum-ui/Button';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { type FilterResult, SelectFilter, type SelectOption } from '@vritti/quantum-ui/Select';
import { Switch, SwitchFilter } from '@vritti/quantum-ui/Switch';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { FreeQtyPreview } from '@/components/FreeQtyPreview';
import {
  type AddPurchaseAllocationFormData,
  buildAddPurchaseAllocationSchema,
  type PurchaseDetail,
  type PurchaseItem,
  toOrderingQty,
} from '@/schemas/purchases';
import { type SupplierItemPrice, supplierPriceAdditionalsSchema } from '@/schemas/suppliers';
import { computeFreeQty } from '@/utils/freeQty';
import type { PurchasesBinding } from '../bindings';
import { AllocationPreview } from './AllocationPreview';
import { AllocationQuantityField } from './AllocationQuantityField';
import { allocationCaps, useAllocationUnits } from './useAllocationUnits';

interface AddAllocationDialogProps {
  binding: PurchasesBinding;
  purchase: PurchaseDetail;
  item: Pick<PurchaseItem, 'id' | 'inventoryItemId' | 'primaryQty'> & {
    allocatedPrimaryQty: number;
    supplierItemsRequired: boolean;
  };
  onSuccess: () => void;
  onCancel: () => void;
}

// The currencies a picked supplier trades in, its default first
function supplierCurrencies(option: SelectOption | null): string[] {
  const codes = option?.additionals?.currencyCodes;
  const defaultCode = option?.additionals?.currencyCode;
  const all = Array.isArray(codes) ? codes.map(String) : [];
  return typeof defaultCode === 'string' ? [defaultCode, ...all.filter((code) => code !== defaultCode)] : all;
}

// What a picked supplier charges today for the item in the picker's unit, when the picker sent a valid one
function supplierItemPrice(option: SelectOption | null): SupplierItemPrice | null {
  const parsed = supplierPriceAdditionalsSchema.safeParse(option?.additionals);
  return parsed.success ? parsed.data.itemPrice : null;
}

// Allocates part of an unreleased item to a supplier in an ordering unit, no more than the item still needs save rounding up
// to a whole unit; the price may be left empty for a direct purchase, where the supplier invoice sets it
export const AddAllocationDialog: React.FC<AddAllocationDialogProps> = ({
  binding,
  purchase,
  item,
  onSuccess,
  onCancel,
}) => {
  const { SupplierSelector } = binding;
  const [currencies, setCurrencies] = useState<string[]>([]);
  const [supplierId, setSupplierId] = useState<string>();
  // Narrows the picker to the suppliers the legal entity set the item up for; always so where the site's rules require it
  const [suppliedOnly, setSuppliedOnly] = useState(true);
  const onlySupplying = suppliedOnly || item.supplierItemsRequired;
  // The unit the picker prices its suppliers in, kept in step with the unit the allocation is ordered in
  const [pricedUomId, setPricedUomId] = useState<string>();
  const units = useAllocationUnits({
    inventoryItemId: item.inventoryItemId,
    supplierId,
    supplierItemsRequired: item.supplierItemsRequired,
  });
  const form = useForm<AddPurchaseAllocationFormData>({
    resolver: zodResolver(buildAddPurchaseAllocationSchema(units.rules)),
    defaultValues: { hasScheme: false },
  });
  const addMutation = binding.useAddAllocation({ onSuccess });
  const [hasScheme, uomId, primaryQty, schemeBuyQty, schemeFreeQty] = useWatch({
    control: form.control,
    name: ['hasScheme', 'uomId', 'primaryQty', 'schemeBuyQty', 'schemeFreeQty'],
  });
  const caps = allocationCaps(units, {
    uomId,
    primaryQty,
    neededPrimaryQty: item.primaryQty,
    otherPrimaryQty: item.allocatedPrimaryQty,
  });
  // The picker prices in the units the allocation may be ordered in, every unit of the item while a supplier is awaited
  const priceUnits = units.awaitingSupplier ? units.itemUnits : units.orderableUnits;
  const priceUnitId = pricedUomId ?? uomId ?? units.defaultUnitId ?? units.displayUnitId;
  const priceUnit = priceUnits.find((unit) => unit.id === priceUnitId);

  // Orders in the default unit until another is picked, and again once the units it was picked from change
  useEffect(() => {
    if (!units.defaultUnitId || units.rules.units.some((unit) => unit.id === uomId)) return;
    form.setValue('uomId', units.defaultUnitId);
    setPricedUomId(units.defaultUnitId);
  }, [form, units, uomId]);

  // A new supplier offers its own currencies and clears a price entered in another one; its price today, already in the
  // unit ordered in, fills the price, and where the site's rules require supplier items one with no price in that unit
  // orders in its own units instead
  const handleSupplierSelect = (option: SelectOption | null) => {
    setSupplierId(option ? String(option.value) : undefined);
    setCurrencies(supplierCurrencies(option));
    form.resetField('unitPrice');
    const price = supplierItemPrice(option);
    if (price) {
      form.setValue('uomId', price.uomId, { shouldDirty: true });
      form.setValue('unitPrice', price.unitPrice, { shouldDirty: true });
    } else if (item.supplierItemsRequired) {
      form.resetField('uomId');
    }
  };

  // Orders in the unit the quantity now reads in and prices the picker in it, clearing a price that was per the old unit
  // and checking the quantity against it again once submitted
  const handleAnchorUnitChange = (nextUomId: string) => {
    setPricedUomId(nextUomId);
    if (nextUomId !== uomId) form.resetField('unitPrice');
    form.setValue('uomId', nextUomId, { shouldDirty: true });
    if (form.formState.isSubmitted) void form.trigger('primaryQty');
  };

  // Prices the picker in the unit, and orders in it too where the allocation may be ordered in that unit
  const handlePriceUnitChange = ({ value }: FilterResult) => {
    const nextUomId = String(value);
    if (units.orderableUnits.some((unit) => unit.id === nextUomId)) handleAnchorUnitChange(nextUomId);
    else setPricedUomId(nextUomId);
  };

  return (
    <Form
      form={form}
      mutation={addMutation}
      resetOnSuccess
      onCancel={onCancel}
      fieldMapping={{ uomQty: 'primaryQty', uomId: 'primaryQty' }}
      transformSubmit={(data) => ({
        id: purchase.id,
        purchaseItemId: item.id,
        supplierId: data.supplierId,
        uomId: data.uomId,
        uomQty: toOrderingQty(data.primaryQty, data.uomId, units.rules.units),
        unitPrice: data.unitPrice?.value ? data.unitPrice : undefined,
        schemeBuyQty: data.hasScheme ? data.schemeBuyQty : undefined,
        schemeFreeQty: data.hasScheme ? data.schemeFreeQty : undefined,
      })}
    >
      <AllocationPreview
        inventoryItemId={item.inventoryItemId}
        neededPrimaryQty={item.primaryQty}
        allocatedPrimaryQty={item.allocatedPrimaryQty}
        primaryQty={primaryQty}
        unitId={uomId}
      />
      <FormSection title="Supplier" contentClassName="block">
        <SupplierSelector
          name="supplierId"
          pricedItemId={item.inventoryItemId}
          pricedUomId={priceUnit?.id}
          pricedUomSymbol={priceUnit?.symbol}
          description={
            onlySupplying
              ? "Suppliers enrolled at the purchase's site that the legal entity set this item up for"
              : "Every supplier enrolled at the purchase's site; those the legal entity set this item up for are marked"
          }
          params={{
            ...binding.supplierParams?.(purchase.siteId),
            suppliedItemIds: item.inventoryItemId,
            ...(onlySupplying ? { onlySupplying: true } : {}),
          }}
          header={
            <div className="flex flex-wrap items-center gap-2 px-3 pb-2">
              <SwitchFilter
                name="onlySupplying"
                label="Supplies this item"
                mode="context"
                value={onlySupplying ? { field: 'onlySupplying', operator: 'equals', value: 'true' } : null}
                onChange={(condition) => setSuppliedOnly(condition !== null)}
                disabled={item.supplierItemsRequired}
                disabledTip="This site buys this item only from suppliers the legal entity set it up for."
              />
              <SelectFilter
                name="pricedUomId"
                label="Unit"
                mode="context"
                options={priceUnits.map((unit) => ({ value: unit.id, label: unit.symbol, description: unit.name }))}
                value={priceUnit?.id}
                onChange={handlePriceUnitChange}
                clearable={false}
                selectFirst
                loading={units.loading}
              />
            </div>
          }
          onOptionSelect={handleSupplierSelect}
        />
      </FormSection>
      <FormSection title="Quantity & Price" contentClassName="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
        <AllocationQuantityField
          name="primaryQty"
          label="Quantity"
          units={units}
          caps={caps}
          onAnchorUnitChange={handleAnchorUnitChange}
        />
        <CurrencyField
          name="unitPrice"
          label="Unit Price"
          currencies={currencies}
          defaultCurrencyCode={currencies[0]}
          description={caps.anchor ? `Per ${caps.anchor.symbol}` : undefined}
        />
      </FormSection>
      <FormSection title="Free Goods Scheme" contentClassName="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="sm:col-span-3">
          <Switch name="hasScheme" label="Free goods scheme" description="Supplier ships bonus units on this item." />
        </div>
        {hasScheme && (
          <>
            <TextField name="schemeBuyQty" label="Buy" type="number" integer positive placeholder="e.g. 9" />
            <TextField name="schemeFreeQty" label="Get Free" type="number" integer positive placeholder="e.g. 1" />
            <FreeQtyPreview
              value={computeFreeQty(caps.uomQty, schemeBuyQty, schemeFreeQty, hasScheme)}
              uomSymbol={caps.anchor?.symbol}
            />
          </>
        )}
      </FormSection>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Allocating...">
          Allocate
        </Button>
      </DialogActions>
    </Form>
  );
};
