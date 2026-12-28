import { Button } from '@vritti/quantum-ui/Button';
import { useContextState } from '@vritti/quantum-ui/ContextBar';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import type { CurrencyCode, CurrencyValue } from '@vritti/quantum-ui/currency';
import { DatePicker } from '@vritti/quantum-ui/Date';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { parse } from '@vritti/quantum-ui/date-fns';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { Switch } from '@vritti/quantum-ui/Switch';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { FreeQtyPreview } from '@/components/FreeQtyPreview';
import { useBatchUnit } from '@/components/inventory-items/useBatchUnit';
import { pricedByContentField } from '@/components/prices/pricedByContentField';
import { ExchangeRateUsageValues, useProposedExchangeRate } from '@/hooks/shared/useProposedExchangeRate';
import { enteredUnitPrice, pricedPerSymbol } from '@/schemas/batch-size';
import {
  type AddPurchaseOrderItemFormData,
  buildAddPurchaseOrderItemSchema,
  OWN_SITE_PRICE_TIP,
  type PurchaseOrderDetail,
  type PurchaseOrderItemDefaults,
} from '@/schemas/purchase-orders';
import { UomPickerModeValues } from '@/schemas/uom';
import { InventoryItemSelector } from '@/selectors/inventory-item';
import { InventoryItemMrpSelector } from '@/selectors/inventory-item-mrp';
import { type UomOption, UomSelector } from '@/selectors/uom';
import { rateOfRatio, ratioOfRate } from '@/utils/exchangeRatio';
import { computeFreeQty } from '@/utils/freeQty';
import { isWholeMultiple, roundUpToMultiple } from '@/utils/orderMultiple';
import type { PurchaseOrdersBinding } from '../../../bindings';
import { ConversionPreview } from '../../../ConversionPreview';
import { lineControlsSection } from './lineControlsSection';

interface AddPurchaseOrderItemDialogProps {
  binding: PurchaseOrdersBinding;
  purchaseOrder: PurchaseOrderDetail;
  onSuccess: () => void;
  onCancel: () => void;
}

// Orders an item the order's site carries, in one of its units, priced as the supplier quotes it; the supplier's item
// for it at the site, when there is one, fills the unit, price, scheme and minimum order
export const AddPurchaseOrderItemDialog: React.FC<AddPurchaseOrderItemDialogProps> = ({
  binding,
  purchaseOrder,
  onSuccess,
  onCancel,
}) => {
  const mutation = binding.useAddItem({ onSuccess });

  // The picked unit, whose decimals the quantity keeps to
  const unitPicker = useContextState<UomOption>({});
  const decimals = unitPicker.selectedOption?.additionals.decimals;
  // The site's rules buy the picked item only in the units the legal entity set up as the supplier's items
  const [supplierUnitsOnly, setSupplierUnitsOnly] = useState<boolean>(false);
  const [itemCurrency, setItemCurrency] = useState<CurrencyCode>(purchaseOrder.currencyCode);
  const isForeign = itemCurrency !== purchaseOrder.currencyCode;
  const storedRate = purchaseOrder.conversionRates[itemCurrency];

  const toOwnSite = purchaseOrder.supplyingSiteId !== null;
  const schema = useMemo(
    () => buildAddPurchaseOrderItemSchema({ orderDate: purchaseOrder.orderDate, toOwnSite, decimals }),
    [purchaseOrder.orderDate, toOwnSite, decimals],
  );
  const form = useForm<AddPurchaseOrderItemFormData>({
    resolver: zodResolver(schema),
    defaultValues: { uomQty: 0, pricedByContent: false, isEstimatedPrice: false, hasScheme: false },
  });
  // The rate starts from the organization's rate in force on the document's date, until another is typed
  const proposedRate = useProposedExchangeRate(
    ExchangeRateUsageValues.PURCHASING,
    { from: storedRate ? undefined : itemCurrency, to: purchaseOrder.currencyCode },
    purchaseOrder.orderDate,
  );
  useEffect(() => {
    if (proposedRate === undefined || form.getFieldState('conversionRate').isDirty) return;
    form.setValue('conversionRate', proposedRate);
  }, [proposedRate, form]);

  const [
    inventoryItemId,
    uomId,
    mrpId,
    hasScheme,
    unitPrice,
    uomQty,
    enteredRate,
    schemeBuyQty,
    schemeFreeQty,
    isEstimatedPrice,
    invoicing,
    pricedByContent,
  ] = useWatch({
    control: form.control,
    name: [
      'inventoryItemId',
      'uomId',
      'mrpId',
      'hasScheme',
      'unitPrice',
      'uomQty',
      'conversionRate',
      'schemeBuyQty',
      'schemeFreeQty',
      'isEstimatedPrice',
      'invoicing',
      'pricedByContent',
    ],
  });
  const batchUnit = useBatchUnit(inventoryItemId);
  const pricedPer = pricedPerSymbol(batchUnit, pricedByContent, undefined);
  const priceLabel = pricedPer ? `Price per ${pricedPer}` : 'Unit Price';
  const { data: defaults } = binding.useItemDefaults(purchaseOrder.id, inventoryItemId, uomId, mrpId);
  // The order the defaulted price is read from when the supplier's item has no price in force
  const lastOrder = defaults ? defaults.unitPriceLastOrder : null;
  const fmt = useFormatters();
  const orderHint = defaults ? orderQuantityHint(Number(uomQty), defaults) : undefined;
  const freeQtyPreview = computeFreeQty(uomQty, schemeBuyQty, schemeFreeQty, hasScheme);

  // Fills the supplier's unit when none is picked and the item's current MRP until one is picked or cleared, then the
  // price and scheme for that unit and MRP, and the supplier's confirmation and invoicing until picked; a currency without a PO rate asks for one
  useEffect(() => {
    if (!defaults) return;
    if (!form.getValues('uomId') && defaults.uomId) form.setValue('uomId', defaults.uomId);
    if (form.getValues('mrpId') === undefined && defaults.mrpId) form.setValue('mrpId', defaults.mrpId);
    if (form.getValues('mrp') === undefined && defaults.mrp) form.setValue('mrp', defaults.mrp);
    if (form.getValues('confirmation') === undefined) form.setValue('confirmation', defaults.confirmation);
    if (form.getValues('invoicing') === undefined) form.setValue('invoicing', defaults.invoicing);
    const currency = defaults.unitPrice?.currency ?? purchaseOrder.currencyCode;
    setItemCurrency(currency);
    const needsRate = currency !== purchaseOrder.currencyCode && !purchaseOrder.conversionRates[currency];
    form.setValue('rateCurrency', needsRate ? currency : undefined);
    form.resetField('conversionRate');
    if (defaults.unitPrice) {
      const entered = enteredUnitPrice({ unitPrice: defaults.unitPrice, contentPrice: defaults.contentPrice });
      form.setValue('unitPrice', entered.unitPrice);
      form.setValue('pricedByContent', entered.pricedByContent);
    } else {
      form.resetField('unitPrice');
      form.resetField('pricedByContent');
    }
    form.setValue('schemeBuyQty', defaults.schemeBuyQty ?? undefined);
    form.setValue('schemeFreeQty', defaults.schemeFreeQty ?? undefined);
    form.setValue('hasScheme', defaults.schemeBuyQty != null && defaults.schemeFreeQty != null);
  }, [defaults, form, purchaseOrder.currencyCode, purchaseOrder.conversionRates]);

  // A new item starts from the supplier's unit for it, and only the supplier's units where the site's rules require
  // supplier items
  const handleItemSelect = (sourcingRulesRequired: boolean) => {
    form.resetField('uomId');
    form.resetField('mrpId');
    form.resetField('mrp');
    form.resetField('pricedByContent');
    setSupplierUnitsOnly(sourcingRulesRequired);
  };

  // Clears the MRP picked for the previous unit
  const handleUnitPick = () => {
    form.resetField('mrpId');
    form.resetField('mrp');
  };

  return (
    <Form
      form={form}
      mutation={mutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        id: purchaseOrder.id,
        inventoryItemId: data.inventoryItemId,
        uomId: data.uomId,
        ...(purchaseOrder.canAddItemMrps
          ? data.mrp
            ? { mrp: data.mrp as CurrencyValue }
            : { mrpId: null }
          : { mrpId: data.mrpId ?? null }),
        uomQty: data.uomQty,
        ...(toOwnSite
          ? {}
          : {
              unitPrice: data.unitPrice as CurrencyValue,
              pricedByContent: data.pricedByContent,
              confirmation: data.confirmation,
              invoicing: data.invoicing,
            }),
        isEstimatedPrice: data.isEstimatedPrice,
        conversionRate:
          data.rateCurrency && data.conversionRate !== undefined ? ratioOfRate(data.conversionRate) : undefined,
        schemeBuyQty: data.schemeBuyQty,
        schemeFreeQty: data.schemeFreeQty,
        hasScheme: data.hasScheme,
        expectedDeliveryDate: data.expectedDeliveryDate || undefined,
      })}
    >
      <FormSection
        title="Item"
        description={`An item this order's site carries, priced in ${purchaseOrder.currencyCode} as of the order date; the supplier's own item for it fills the unit and price.`}
      >
        <InventoryItemSelector
          name="inventoryItemId"
          label="Item"
          mode="forSupplier"
          siteId={purchaseOrder.siteId}
          supplierId={purchaseOrder.supplierId}
          onOptionSelect={(option) => handleItemSelect(option?.additionals.sourcingRulesRequired === true)}
        />
        {!inventoryItemId ? (
          <UomSelector name="uomId" label="Unit" disabled />
        ) : supplierUnitsOnly ? (
          <UomSelector
            key={`${inventoryItemId}-supplier`}
            mode={UomPickerModeValues.SUPPLIER_UNITS}
            name="uomId"
            label="Unit"
            inventoryItemId={inventoryItemId}
            supplierId={purchaseOrder.supplierId}
            selectFirst
            context={unitPicker}
            onOptionSelect={handleUnitPick}
          />
        ) : (
          <UomSelector
            key={inventoryItemId}
            mode={UomPickerModeValues.ITEM_UNITS}
            name="uomId"
            label="Unit"
            inventoryItemId={inventoryItemId}
            selectFirst
            context={unitPicker}
            onOptionSelect={handleUnitPick}
          />
        )}
        {purchaseOrder.canAddItemMrps ? (
          <CurrencyField
            name="mrp"
            label="MRP"
            currencyCode={purchaseOrder.currencyCode}
            placeholder={uomId ? 'No MRP' : 'Select a unit first'}
            disabled={!uomId}
          />
        ) : (
          <InventoryItemMrpSelector
            key={`${inventoryItemId}:${uomId}`}
            name="mrpId"
            label="MRP"
            placeholder={uomId ? 'No MRP' : 'Select a unit first'}
            disabled={!uomId}
            clearable
            inventoryItemId={inventoryItemId}
            uomId={uomId}
            currencyCode={purchaseOrder.currencyCode}
          />
        )}
      </FormSection>

      <FormSection title="Quantity & Price">
        <TextField
          name="uomQty"
          label="Quantity"
          type="number"
          placeholder="e.g. 500"
          decimals={decimals}
          positive
          description={orderHint}
        />
        <CurrencyField
          name="unitPrice"
          label={isForeign ? `${priceLabel} (${itemCurrency})` : priceLabel}
          currencyCode={itemCurrency}
          placeholder="Enter unit price"
          description={
            lastOrder &&
            unitPrice?.value ===
              (defaults?.contentPrice ? defaults.contentPrice.unitPrice.value : defaults?.unitPrice?.value)
              ? `No price in force: from last order ${lastOrder.poNumber} of ${fmt.date(lastOrder.orderDate).primary}`
              : undefined
          }
          disabled={toOwnSite}
          disabledTip={OWN_SITE_PRICE_TIP}
        />
        {pricedByContentField(batchUnit, { disabled: toOwnSite, disabledTip: OWN_SITE_PRICE_TIP })}
        <Switch
          name="isEstimatedPrice"
          label="Estimated price"
          description="The supplier's invoice brings the actual price."
          disabled={toOwnSite}
          disabledTip={OWN_SITE_PRICE_TIP}
        />
        {isForeign && !storedRate && (
          <TextField
            name="conversionRate"
            label={`1 ${itemCurrency} in ${purchaseOrder.currencyCode}`}
            type="number"
            placeholder="e.g. 83.25"
            positive
            nonZero
            description={`Applies to every ${itemCurrency} line on this PO`}
          />
        )}
        {isForeign && (
          <ConversionPreview
            price={unitPrice}
            poCurrencyCode={purchaseOrder.currencyCode}
            rate={storedRate ? rateOfRatio(storedRate) : enteredRate}
          />
        )}
      </FormSection>

      {lineControlsSection({ toOwnSite, ordering: purchaseOrder.ordering, invoicing, isEstimatedPrice })}

      <FormSection
        title="Delivery"
        description="Leave it empty for the order date plus the item's lead time at the site."
      >
        <DatePicker
          name="expectedDeliveryDate"
          label="Expected Delivery"
          placeholder="From the item's lead time"
          minDate={parse(purchaseOrder.orderDate, 'yyyy-MM-dd', new Date())}
        />
      </FormSection>

      <FormSection title="Free Goods Scheme" contentClassName="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="sm:col-span-3">
          <Switch
            name="hasScheme"
            label="Free goods scheme"
            description="Supplier ships bonus units on this item."
            disabled={toOwnSite}
            disabledTip={OWN_SITE_PRICE_TIP}
          />
        </div>
        {hasScheme && (
          <>
            <TextField name="schemeBuyQty" label="Buy" type="number" integer positive placeholder="e.g. 9" />
            <TextField name="schemeFreeQty" label="Get Free" type="number" integer positive placeholder="e.g. 1" />
            <FreeQtyPreview value={freeQtyPreview} />
          </>
        )}
      </FormSection>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add Line Item
        </Button>
      </DialogActions>
    </Form>
  );
};

// Names the least the supplier sells per order and the step it sells in, and what the quantity typed misses of either
function orderQuantityHint(
  quantity: number,
  { minOrderQuantity, orderMultiple }: Pick<PurchaseOrderItemDefaults, 'minOrderQuantity' | 'orderMultiple'>,
): string | undefined {
  if (quantity > 0 && minOrderQuantity !== null && quantity < minOrderQuantity) {
    return `Below the supplier's minimum order of ${minOrderQuantity}`;
  }
  if (quantity > 0 && !isWholeMultiple(quantity, orderMultiple)) {
    return `The supplier sells in multiples of ${orderMultiple}: ${roundUpToMultiple(quantity, orderMultiple)} is the next`;
  }
  const terms = [
    minOrderQuantity === null ? null : `minimum order ${minOrderQuantity}`,
    orderMultiple === null ? null : `multiples of ${orderMultiple}`,
  ].filter((term) => term !== null);
  return terms.length > 0 ? `The supplier's ${terms.join(', ')}` : undefined;
}
