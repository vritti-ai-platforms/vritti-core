import { Button } from '@vritti/quantum-ui/Button';
import { useContextState } from '@vritti/quantum-ui/ContextBar';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import { DatePicker } from '@vritti/quantum-ui/Date';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import type { QuantityUnit } from '@vritti/quantum-ui/QuantityField';
import { Switch } from '@vritti/quantum-ui/Switch';
import { TextField } from '@vritti/quantum-ui/TextField';
import type { FilterCondition } from '@vritti/quantum-ui/types/conditions';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useMemo, useRef } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { FreeQtyPreview } from '@/components/FreeQtyPreview';
import { useBatchUnit } from '@/components/inventory-items/useBatchUnit';
import { useItemUnits } from '@/components/inventory-items/useItemUnits';
import { pricedByContentField } from '@/components/prices/pricedByContentField';
import { pricedPerSymbol } from '@/schemas/batch-size';
import {
  type AddPurchaseAllocationFormData,
  buildAddPurchaseAllocationSchema,
  type PurchaseDetail,
  type PurchaseItem,
} from '@/schemas/purchases';
import { currenciesDefaultFirst, type SupplierItemPrice, SupplierPickerModeValues } from '@/schemas/suppliers';
import type { PricedSupplierPickerOption } from '@/selectors/supplier';
import { chargedPriceEntry } from '@/selectors/supplier/SupplierPriceOptionRow';
import { computeFreeQty } from '@/utils/freeQty';
import type { ProcessingPurchasesBinding } from '../bindings';
import { AllocationSchedulePreview } from '../schedule/AllocationSchedulePreview';
import { AllocationPreview } from './AllocationPreview';
import { AllocationQuantityField } from './AllocationQuantityField';
import { allocationCaps, allocationLimit, type FreeGoodsScheme, schemeInUnit } from './allocationCaps';
import { useLatestOrderDate } from './useLatestOrderDate';

interface AddAllocationDialogProps {
  binding: ProcessingPurchasesBinding;
  purchase: PurchaseDetail;
  item: Pick<PurchaseItem, 'id' | 'inventoryItemId' | 'primaryQty' | 'siteId' | 'defaultOrderDate' | 'neededBy'> & {
    allocatedPrimaryQty: number;
    sourcingRulesRequired: boolean;
    preferredSupplierId: string | null;
    // Today at the item's site
    today: string;
  };
  onSuccess: () => void;
  onCancel: () => void;
}

const DIRTY = { shouldDirty: true } as const;
const NO_CURRENCIES: CurrencyCode[] = [];

// The picker's "Supplies this item" filter, on
const SUPPLIES_ITEM: FilterCondition = { field: 'onlySupplying', operator: 'equals', value: 'true' };
const SUPPLIES_ITEM_ONLY = [SUPPLIES_ITEM];

// What the selected supplier's option brings that the form does not keep: the currencies it trades in, its default first,
// whether it is a site of ours (which supplies by stock transfer, unpriced) and the units it sells or offers the item in
interface SelectedSupplier {
  id: string;
  currencies: CurrencyCode[];
  isInternal: boolean;
  soldUomIds: string[];
}

// Reads the selected supplier off its option
function selectedSupplierOf(option: PricedSupplierPickerOption | null): SelectedSupplier | null {
  if (!option) return null;
  return {
    id: String(option.value),
    currencies: currenciesDefaultFirst(option.additionals),
    isInternal: !!option.additionals.supplyingSite,
    soldUomIds: option.additionals.soldUomIds ?? [],
  };
}

// What a picked supplier charges for the item in the picker's unit on the order date (today when none)
function supplierItemPrice(option: PricedSupplierPickerOption | null): SupplierItemPrice | null {
  return option ? option.additionals.itemPrice : null;
}

// Whether an entered price is what the supplier's price charges, for the goods or for their content alike
function isChargedPrice(
  price: SupplierItemPrice,
  entered: { currency: CurrencyCode; value: string | number },
  pricedByContent: boolean,
): boolean {
  const charged = chargedPriceEntry(price);
  return (
    charged.pricedByContent === pricedByContent &&
    charged.unitPrice.currency === entered.currency &&
    String(charged.unitPrice.value) === String(entered.value)
  );
}

// The free-goods scheme a supplier's price carries, if any
function priceScheme(price: SupplierItemPrice): FreeGoodsScheme | null {
  if (price.schemeBuyQty === null || price.schemeFreeQty === null) return null;
  return { buyQty: price.schemeBuyQty, freeQty: price.schemeFreeQty };
}

// Allocates part of an unreleased item to a supplier in an ordering unit, no more than the item still needs save rounding up
// to a whole unit; the price may be left empty for a direct purchase, where the supplier invoice sets it, and a site of
// ours supplies by stock transfer with no price or scheme
export const AddAllocationDialog: React.FC<AddAllocationDialogProps> = ({
  binding,
  purchase,
  item,
  onSuccess,
  onCancel,
}) => {
  const { SupplierSelector } = binding.processing;

  // The supplier picker's state: its "Supplies this item" filter, on to start with (and kept on by its disabled switch
  // where the site's rules require it), and the supplier picked, whose units decide the form's rules and so are needed
  // before the form is
  const supplierPicker = useContextState<PricedSupplierPickerOption>({ defaultClearableContext: SUPPLIES_ITEM_ONLY });
  const onlySupplying = supplierPicker.contextValue('onlySupplying') === 'true';
  const selectedSupplier = useMemo(
    () => selectedSupplierOf(supplierPicker.selectedOption),
    [supplierPicker.selectedOption],
  );
  const currencies = selectedSupplier?.currencies ?? NO_CURRENCIES;
  const isInternal = selectedSupplier?.isInternal === true;
  // Where the site's rules require supplier items, only the units an external supplier sells the item in, waiting for
  // one; a site of ours always offers its own units of the item
  const supplierUnitsOnly = item.sourcingRulesRequired && !isInternal;
  const uomIds = supplierUnitsOnly || isInternal ? selectedSupplier?.soldUomIds : undefined;
  // The item's units it may be bought in, which the form's rules and caps work with
  const units = useItemUnits(item.inventoryItemId, uomIds);
  const { data: orderMultiples } = binding.processing.usePurchaseItemOrderMultiples(
    purchase.id,
    item.id,
    selectedSupplier?.id,
  );
  const limit = allocationLimit(item.primaryQty, item.allocatedPrimaryQty, orderMultiples);
  const form = useForm<AddPurchaseAllocationFormData>({
    resolver: zodResolver(
      buildAddPurchaseAllocationSchema({ units: units.allowedUnits, primaryUnitId: units.primaryUnitId }, limit),
    ),
    defaultValues: {
      hasScheme: false,
      pricedByContent: false,
      ...(item.preferredSupplierId ? { supplierId: item.preferredSupplierId } : {}),
      ...(item.defaultOrderDate ? { orderDate: item.defaultOrderDate } : {}),
    },
  });
  const latestOrderDate = useLatestOrderDate(item.siteId);
  const addMutation = binding.processing.useAddAllocation({ onSuccess });
  const [hasScheme, uomId, primaryQty, schemeBuyQty, schemeFreeQty, orderDate] = useWatch({
    control: form.control,
    name: ['hasScheme', 'uomId', 'primaryQty', 'schemeBuyQty', 'schemeFreeQty', 'orderDate'],
  });
  const caps = allocationCaps(units, {
    uomId,
    primaryQty,
    limit,
    scheme: { hasScheme, schemeBuyQty, schemeFreeQty },
  });

  // What the price is per, and — while it is still the picker's — the order it is read from when the supplier has no
  // price in force
  const pickedPrice = supplierItemPrice(supplierPicker.selectedOption);
  const [enteredUnitPrice, pricedByContent] = useWatch({
    control: form.control,
    name: ['unitPrice', 'pricedByContent'],
  });
  const batchUnit = useBatchUnit(item.inventoryItemId);
  const pricedPer = pricedPerSymbol(batchUnit, pricedByContent, caps.anchor?.symbol);
  const fromLastOrder =
    pickedPrice?.lastOrder &&
    enteredUnitPrice &&
    pickedPrice.uomId === uomId &&
    isChargedPrice(pickedPrice, enteredUnitPrice, pricedByContent)
      ? pickedPrice.lastOrder
      : null;
  const fmt = useFormatters();
  const priceNote = [
    pricedPer ? `Per ${pricedPer}` : null,
    fromLastOrder
      ? `No price in force: from last order ${fromLastOrder.poNumber} of ${fmt.date(fromLastOrder.orderDate).primary}`
      : null,
  ]
    .filter((part) => part !== null)
    .join(' · ');

  // The picker prices suppliers in the unit ordered in
  const pickerUnit = units.unitById(uomId);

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

  const clearPrice = () => {
    form.resetField('unitPrice');
    form.resetField('pricedByContent');
  };

  // What the picker last filled the price with, which a price still equal to it is taken to be
  const lastPickerPrice = useRef<SupplierItemPrice | null>(null);

  // Takes the supplier's price at the quantity ordered, and the scheme it carries when no scheme is set
  const fillFromPrice = (price: SupplierItemPrice) => {
    const charged = chargedPriceEntry(price);
    lastPickerPrice.current = price;
    form.setValue('unitPrice', charged.unitPrice, DIRTY);
    form.setValue('pricedByContent', charged.pricedByContent, DIRTY);
    const scheme = priceScheme(price);
    if (scheme && !form.getValues('hasScheme')) setScheme(scheme);
  };

  // A new supplier starts afresh with its price and scheme in the unit it prices the item in (its currencies and units
  // come through the picker's state); where the site's rules require supplier items, an external one with no price
  // orders in its own units instead. A site of ours is unpriced and keeps the unit while it offers it. The preferred
  // supplier the form starts on comes through here too, as the picker loads it
  const handleSupplierSelect = (option: PricedSupplierPickerOption | null) => {
    clearPrice();
    setScheme(null);
    if (option?.additionals.supplyingSite) {
      if (!option.additionals.soldUomIds?.includes(form.getValues('uomId'))) form.resetField('uomId');
      return;
    }
    const price = supplierItemPrice(option);
    if (price) {
      form.setValue('uomId', price.uomId, DIRTY);
      fillFromPrice(price);
    } else if (item.sourcingRulesRequired) {
      form.resetField('uomId');
    }
  };

  // The picker priced the picked supplier again under new filters — another unit, day or quantity: its price fills an
  // empty price, and replaces one that was the picker's own before, when it is per the unit ordered in. A price typed
  // by hand stays
  const handleSupplierRepriced = (option: PricedSupplierPickerOption | null) => {
    if (option?.additionals.supplyingSite) return;
    const price = supplierItemPrice(option);
    if (!price || price.uomId !== form.getValues('uomId')) return;
    const entered = form.getValues('unitPrice');
    const last = lastPickerPrice.current;
    const wasPickerPrice = !!entered && !!last && isChargedPrice(last, entered, form.getValues('pricedByContent'));
    if (entered?.value && !wasPickerPrice) return;
    fillFromPrice(price);
  };

  // A new order date prices the picker on that day: the old day's price is cleared and the picker's refills it
  const handleOrderDateChange = () => {
    clearPrice();
  };

  // The price to send: none when it is still the picker's price for the unit ordered in, so the server prices the
  // allocation on its order date and keeps it following that date
  const enteredPrice = (data: AddPurchaseAllocationFormData) => {
    if (!data.unitPrice?.value) return {};
    const entered = { unitPrice: data.unitPrice, pricedByContent: data.pricedByContent };
    const price = supplierItemPrice(supplierPicker.selectedOption);
    if (!price || price.uomId !== data.uomId) return entered;
    return isChargedPrice(price, data.unitPrice, data.pricedByContent) ? {} : entered;
  };

  // Orders in another unit, which the picker then prices in: the old unit's price is cleared (the supplier's price in
  // the new unit refills it once the picker has it) and the scheme is counted in the new unit
  const handleUnitChange = (unit: QuantityUnit, previousUnit: QuantityUnit | undefined) => {
    clearPrice();
    if (hasScheme) setScheme(schemeInUnit({ buyQty: schemeBuyQty, freeQty: schemeFreeQty }, previousUnit, unit));
  };

  // The picker's Unit filter is the unit ordered in: picking one there orders in it
  const handlePickerUnitChange = (pickedUomId: string) => {
    const unit = units.unitById(pickedUomId);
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
        ...(isInternal ? {} : enteredPrice(data)),
        schemeBuyQty: data.hasScheme && !isInternal ? data.schemeBuyQty : undefined,
        schemeFreeQty: data.hasScheme && !isInternal ? data.schemeFreeQty : undefined,
        orderDate: data.orderDate || undefined,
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
      <FormSection title="Supplier" contentClassName="grid grid-cols-1 gap-4">
        <DatePicker
          name="orderDate"
          label="Order Date"
          maxDate={latestOrderDate}
          clearable
          onChange={handleOrderDateChange}
        />
        <SupplierSelector
          name="supplierId"
          mode={SupplierPickerModeValues.PRICED}
          context={supplierPicker}
          pricedItemId={item.inventoryItemId}
          pricedUomId={uomId}
          pricedUomSymbol={pickerUnit?.symbol}
          pricedQuantity={caps.uomQty}
          pricedOnDate={orderDate ?? undefined}
          {...(item.neededBy ? { neededBy: item.neededBy } : {})}
          description={
            onlySupplying
              ? "Suppliers orderable at the item's site that are set up for this item"
              : "Every supplier orderable at the item's site; those set up for this item are marked"
          }
          siteId={item.siteId}
          purchasingOrganizationId={purchase.purchasingOrganizationId}
          suppliersMustSupplyItem={item.sourcingRulesRequired}
          onPricedUomChange={handlePickerUnitChange}
          pricedUomSupplierId={supplierUnitsOnly ? selectedSupplier?.id : undefined}
          onOptionSelect={handleSupplierSelect}
          onSelectionRefresh={handleSupplierRepriced}
        />
        <AllocationSchedulePreview
          neededBy={item.neededBy}
          orderDate={orderDate || null}
          today={item.today}
          leadTimeDays={
            supplierPicker.selectedOption ? supplierPicker.selectedOption.additionals.leadTimeDays : undefined
          }
        />
      </FormSection>
      {!isInternal && (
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
      )}
      <FormSection
        title={isInternal ? 'Quantity' : 'Quantity & Price'}
        contentClassName="grid grid-cols-1 items-start gap-4 sm:grid-cols-2"
      >
        <AllocationQuantityField
          name="primaryQty"
          label="Quantity"
          form={form}
          inventoryItemId={item.inventoryItemId}
          uomIds={uomIds}
          awaitingSupplier={!selectedSupplier}
          caps={caps}
          onUnitChange={handleUnitChange}
        />
        {!isInternal && (
          <CurrencyField
            name="unitPrice"
            label="Unit Price"
            currencies={currencies}
            defaultCurrencyCode={currencies[0]}
            description={priceNote}
          />
        )}
        {!isInternal && batchUnit && <div className="sm:col-span-2">{pricedByContentField(batchUnit)}</div>}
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
