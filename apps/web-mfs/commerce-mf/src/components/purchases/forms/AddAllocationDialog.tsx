import { Button } from '@vritti/quantum-ui/Button';
import { useContextState } from '@vritti/quantum-ui/ContextBar';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import { type CurrencyCode, isCurrencyCode } from '@vritti/quantum-ui/currency';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import type { QuantityUnit } from '@vritti/quantum-ui/QuantityField';
import { SelectFilter, type SelectOption } from '@vritti/quantum-ui/Select';
import { Switch, SwitchFilter } from '@vritti/quantum-ui/Switch';
import { TextField } from '@vritti/quantum-ui/TextField';
import type { FilterCondition } from '@vritti/quantum-ui/types/conditions';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { FreeQtyPreview } from '@/components/FreeQtyPreview';
import { type ItemUnits, NO_ITEM_UNITS } from '@/components/inventory-items/useItemUnits';
import {
  type AddPurchaseAllocationFormData,
  buildAddPurchaseAllocationSchema,
  type PurchaseDetail,
  type PurchaseItem,
} from '@/schemas/purchases';
import {
  type SupplierItemPrice,
  supplierPriceAdditionalsSchema,
  supplierSoldUomsAdditionalsSchema,
} from '@/schemas/suppliers';
import { computeFreeQty } from '@/utils/freeQty';
import type { PurchasesBinding } from '../bindings';
import { AllocationPreview } from './AllocationPreview';
import { AllocationQuantityField } from './AllocationQuantityField';
import { allocationCaps, allocationLimit, type FreeGoodsScheme, schemeInUnit } from './allocationCaps';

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

const DIRTY = { shouldDirty: true } as const;
const NO_CURRENCIES: CurrencyCode[] = [];

// The picker's "Supplies this item" filter, on
const SUPPLIES_ITEM: FilterCondition = { field: 'onlySupplying', operator: 'equals', value: 'true' };
const SUPPLIES_ITEM_ONLY = [SUPPLIES_ITEM];

// The picker's Unit filter set to a unit
function pricedIn(uomId: string): FilterCondition {
  return { field: 'pricedUomId', operator: 'equals', value: uomId };
}

// What the selected supplier's option brings that the form does not keep: the currencies it trades in, its default first,
// and the units it sells the item in
interface SelectedSupplier {
  id: string;
  currencies: CurrencyCode[];
  soldUomIds: string[];
}

// Reads the selected supplier off its option
function selectedSupplierOf(option: SelectOption | null): SelectedSupplier | null {
  if (!option) return null;
  const codes = option.additionals?.currencyCodes;
  const defaultCode = option.additionals?.currencyCode;
  const all = Array.isArray(codes) ? codes.filter(isCurrencyCode) : [];
  const sold = supplierSoldUomsAdditionalsSchema.safeParse(option.additionals);
  return {
    id: String(option.value),
    currencies: isCurrencyCode(defaultCode) ? [defaultCode, ...all.filter((code) => code !== defaultCode)] : all,
    soldUomIds: (sold.success && sold.data.soldUomIds) || [],
  };
}

// What a picked supplier charges today for the item in the picker's unit, when the picker sent a valid one
function supplierItemPrice(option: SelectOption | null): SupplierItemPrice | null {
  const parsed = supplierPriceAdditionalsSchema.safeParse(option?.additionals);
  return parsed.success ? parsed.data.itemPrice : null;
}

// The free-goods scheme a supplier's price carries, if any
function priceScheme(price: SupplierItemPrice): FreeGoodsScheme | null {
  if (price.schemeBuyQty === null || price.schemeFreeQty === null) return null;
  return { buyQty: price.schemeBuyQty, freeQty: price.schemeFreeQty };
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

  // The supplier picker's state: its header filters — only suppliers set up for the item to start with (always so where
  // the site's rules require it), and the unit it prices them in — and the supplier picked, whose units decide the
  // form's rules and so are needed before the form is
  const supplierPicker = useContextState({
    initialContext: SUPPLIES_ITEM_ONLY,
    defaultContext: item.supplierItemsRequired ? SUPPLIES_ITEM_ONLY : undefined,
    onChange: (field, condition) => handlePickerFilterChange(field, condition),
  });
  const onlySupplying = supplierPicker.contextValue('onlySupplying') === 'true';
  const selectedSupplier = useMemo(
    () => selectedSupplierOf(supplierPicker.selectedOption),
    [supplierPicker.selectedOption],
  );
  const currencies = selectedSupplier?.currencies ?? NO_CURRENCIES;

  // Where the site's rules require supplier items, only the units the supplier sells the item in, waiting for one
  const awaitingSupplier = item.supplierItemsRequired && !selectedSupplier;
  const uomIds = item.supplierItemsRequired ? selectedSupplier?.soldUomIds : undefined;
  // The item's units as the quantity field loads them
  const [units, setUnits] = useState<ItemUnits>(NO_ITEM_UNITS);
  const form = useForm<AddPurchaseAllocationFormData>({
    resolver: zodResolver(
      buildAddPurchaseAllocationSchema(
        { units: units.allowedUnits, primaryUnitId: units.primaryUnitId },
        allocationLimit(units, item.primaryQty, item.allocatedPrimaryQty),
      ),
    ),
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
    scheme: { hasScheme, schemeBuyQty, schemeFreeQty },
  });

  // The picker prices in the units the item can be ordered in, any of its units while it waits for a supplier
  const pickerUnit = units.allowedUnits.find((unit) => unit.id === supplierPicker.contextValue('pricedUomId'));

  // Keeps the picker pricing in the unit ordered in; while it waits for a supplier, in the item's display unit until
  // another is browsed
  useEffect(() => {
    const pickerUomId = supplierPicker.contextValue('pricedUomId');
    const nextUomId = awaitingSupplier ? (pickerUomId ?? units.displayUnitId) : uomId;
    if (nextUomId && nextUomId !== pickerUomId) supplierPicker.setContext('pricedUomId', pricedIn(nextUomId));
  }, [supplierPicker, awaitingSupplier, units.displayUnitId, uomId]);

  // Sets the free-goods scheme, or clears it with null
  const setScheme = (scheme: FreeGoodsScheme | null) => {
    if (!scheme) {
      form.resetField('hasScheme');
      form.resetField('schemeBuyQty');
      form.resetField('schemeFreeQty');
      return;
    }
    form.setValue('hasScheme', true, DIRTY);
    form.setValue('schemeBuyQty', scheme.buyQty, DIRTY);
    form.setValue('schemeFreeQty', scheme.freeQty, DIRTY);
  };

  // Takes the supplier's price, and the scheme it carries when no scheme is set
  const fillFromPrice = (price: SupplierItemPrice) => {
    form.setValue('unitPrice', price.unitPrice, DIRTY);
    const scheme = priceScheme(price);
    if (scheme && !form.getValues('hasScheme')) setScheme(scheme);
  };

  // A new supplier starts afresh with its price and scheme in the unit it prices the item in (its currencies and units
  // come through the picker's state); where the site's rules require supplier items, one with no price orders in its
  // own units instead
  const handleSupplierSelect = (option: SelectOption | null) => {
    form.resetField('unitPrice');
    setScheme(null);
    const price = supplierItemPrice(option);
    if (price) {
      form.setValue('uomId', price.uomId, DIRTY);
      fillFromPrice(price);
    } else if (item.supplierItemsRequired) {
      form.resetField('uomId');
    }
  };

  // The picker priced the picked supplier again under new filters: its price fills an empty price when it is per the
  // unit ordered in
  const handleSupplierRepriced = (option: SelectOption | null) => {
    const price = supplierItemPrice(option);
    if (!price || price.uomId !== form.getValues('uomId') || form.getValues('unitPrice')?.value) return;
    fillFromPrice(price);
  };

  // Orders in another unit, which the picker then prices in: the old unit's price is cleared (the supplier's price in
  // the new unit refills it once the picker has it) and the scheme is counted in the new unit
  const handleUnitChange = (unit: QuantityUnit, previousUnit: QuantityUnit | undefined) => {
    form.resetField('unitPrice');
    if (hasScheme) setScheme(schemeInUnit({ buyQty: schemeBuyQty, freeQty: schemeFreeQty }, previousUnit, unit));
  };

  // The picker's Unit filter orders in its unit too once a supplier is picked; before that it only browses
  const handlePickerFilterChange = (field: string, condition: FilterCondition | null) => {
    if (field !== 'pricedUomId' || !condition || awaitingSupplier) return;
    const unit = units.unitById(String(condition.value));
    if (!unit || unit.id === uomId) return;
    form.setValue('uomId', unit.id, DIRTY);
    if (form.formState.isSubmitted) void form.trigger('primaryQty');
    handleUnitChange(unit, units.unitById(uomId));
  };

  return (
    <Form
      form={form}
      mutation={addMutation}
      resetOnSuccess
      onCancel={onCancel}
      fieldMapping={{ uomId: 'primaryQty' }}
      transformSubmit={(data) => ({
        id: purchase.id,
        purchaseItemId: item.id,
        supplierId: data.supplierId,
        uomId: data.uomId,
        primaryQty: data.primaryQty,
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
        freePrimaryQty={caps.freePrimaryQty}
        unitId={uomId}
      />
      <FormSection title="Supplier" contentClassName="block">
        <SupplierSelector
          name="supplierId"
          context={supplierPicker}
          pricedItemId={item.inventoryItemId}
          pricedUomSymbol={pickerUnit?.symbol}
          description={
            onlySupplying
              ? "Suppliers enrolled at the purchase's site that the legal entity set this item up for"
              : "Every supplier enrolled at the purchase's site; those the legal entity set this item up for are marked"
          }
          params={{
            ...binding.supplierParams?.(purchase.siteId),
            supplyingInventoryItemIds: item.inventoryItemId,
          }}
          header={
            <div className="flex flex-wrap items-center gap-2 px-3 pb-2">
              <SwitchFilter
                name="onlySupplying"
                label="Supplies this item"
                mode="context"
                disabled={item.supplierItemsRequired}
                disabledTip="This site buys this item only from suppliers the legal entity set it up for."
              />
              <SelectFilter
                name="pricedUomId"
                label="Unit"
                mode="context"
                options={units.allowedUnits.map((unit) => ({
                  value: unit.id,
                  label: unit.symbol,
                  description: unit.name,
                }))}
                clearable={false}
                selectFirst
                loading={units.loading}
              />
            </div>
          }
          onOptionSelect={handleSupplierSelect}
          onSelectionRefresh={handleSupplierRepriced}
        />
      </FormSection>
      <FormSection title="Free Goods Scheme" contentClassName="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="sm:col-span-3">
          <Switch name="hasScheme" label="Free goods scheme" description="Supplier ships bonus units on this item." />
        </div>
        {hasScheme && (
          <>
            <TextField
              name="schemeBuyQty"
              label="Buy"
              type="number"
              integer
              positive
              placeholder="e.g. 9"
              description={caps.anchor ? `In ${caps.anchor.symbol}` : undefined}
            />
            <TextField name="schemeFreeQty" label="Get Free" type="number" integer positive placeholder="e.g. 1" />
            <FreeQtyPreview
              value={computeFreeQty(caps.uomQty, schemeBuyQty, schemeFreeQty, hasScheme)}
              uomSymbol={caps.anchor?.symbol}
            />
          </>
        )}
      </FormSection>
      <FormSection title="Quantity & Price" contentClassName="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
        <AllocationQuantityField
          name="primaryQty"
          label="Quantity"
          form={form}
          inventoryItemId={item.inventoryItemId}
          uomIds={uomIds}
          awaitingSupplier={!selectedSupplier}
          caps={caps}
          onUnitsChange={setUnits}
          onUnitChange={handleUnitChange}
        />
        <CurrencyField
          name="unitPrice"
          label="Unit Price"
          currencies={currencies}
          defaultCurrencyCode={currencies[0]}
          description={caps.anchor ? `Per ${caps.anchor.symbol}` : undefined}
        />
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
