import { Button } from '@vritti/quantum-ui/Button';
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
import { ExchangeRateUsageValues, useProposedExchangeRate } from '@/hooks/shared/useProposedExchangeRate';
import {
  type AddPurchaseOrderItemFormData,
  buildAddPurchaseOrderItemSchema,
  OWN_SITE_PRICE_TIP,
  type PurchaseOrderDetail,
} from '@/schemas/purchase-orders';
import { UomPickerModeValues } from '@/schemas/uom';
import { InventoryItemSelector } from '@/selectors/inventory-item';
import { InventoryItemMrpSelector } from '@/selectors/inventory-item-mrp';
import { type UomOption, UomSelector } from '@/selectors/uom';
import { rateOfRatio, ratioOfRate } from '@/utils/exchangeRatio';
import { computeFreeQty } from '@/utils/freeQty';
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

  const [allowDecimal, setAllowDecimal] = useState<boolean>(false);
  // The site's rules buy the picked item only in the units the legal entity set up as the supplier's items
  const [supplierUnitsOnly, setSupplierUnitsOnly] = useState<boolean>(false);
  const [itemCurrency, setItemCurrency] = useState<CurrencyCode>(purchaseOrder.currencyCode);
  const isForeign = itemCurrency !== purchaseOrder.currencyCode;
  const storedRate = purchaseOrder.conversionRates[itemCurrency];

  const toOwnSite = purchaseOrder.supplyingSiteId !== null;
  const schema = useMemo(
    () => buildAddPurchaseOrderItemSchema(purchaseOrder.orderDate, toOwnSite),
    [purchaseOrder.orderDate, toOwnSite],
  );
  const form = useForm<AddPurchaseOrderItemFormData>({
    resolver: zodResolver(schema),
    defaultValues: { uomQty: 0, isEstimatedPrice: false, hasScheme: false },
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
    ],
  });
  const { data: defaults } = binding.useItemDefaults(purchaseOrder.id, inventoryItemId, uomId, mrpId);
  const minOrder = defaults?.minOrderQuantity ?? undefined;
  // The order the defaulted price is read from when the supplier's item has no price in force
  const lastOrder = defaults ? defaults.unitPriceLastOrder : null;
  const fmt = useFormatters();
  const belowMinOrder = minOrder != null && Number(uomQty) > 0 && Number(uomQty) < minOrder;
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
    if (defaults.unitPrice) form.setValue('unitPrice', defaults.unitPrice);
    else form.resetField('unitPrice');
    form.setValue('schemeBuyQty', defaults.schemeBuyQty ?? undefined);
    form.setValue('schemeFreeQty', defaults.schemeFreeQty ?? undefined);
    form.setValue('hasScheme', defaults.schemeBuyQty != null && defaults.schemeFreeQty != null);
  }, [defaults, form, purchaseOrder.currencyCode, purchaseOrder.conversionRates]);

  // A new item starts from the supplier's unit for it, its primary unit's decimals until a unit is picked, and only the
  // supplier's units where the site's rules require supplier items
  const handleItemSelect = (allowDecimal: boolean, sourcingRulesRequired: boolean) => {
    form.resetField('uomId');
    form.resetField('mrpId');
    form.resetField('mrp');
    setAllowDecimal(allowDecimal);
    setSupplierUnitsOnly(sourcingRulesRequired);
  };

  // Takes the picked unit's decimals and clears the MRP picked for the previous unit
  const handleUnitPick = (option: UomOption) => {
    setAllowDecimal(option.additionals.allowDecimal);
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
          onOptionSelect={(option) =>
            handleItemSelect(
              option?.additionals.allowDecimal === true,
              option?.additionals.sourcingRulesRequired === true,
            )
          }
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
          integer={!allowDecimal}
          positive
          description={
            minOrder == null
              ? undefined
              : belowMinOrder
                ? `Below the supplier's minimum order of ${minOrder}`
                : `Supplier's minimum order: ${minOrder}`
          }
        />
        <CurrencyField
          name="unitPrice"
          label={isForeign ? `Unit Price (${itemCurrency})` : 'Unit Price'}
          currencyCode={itemCurrency}
          placeholder="Enter unit price"
          description={
            lastOrder && unitPrice?.value === defaults?.unitPrice?.value
              ? `No price in force: from last order ${lastOrder.poNumber} of ${fmt.date(lastOrder.orderDate).primary}`
              : undefined
          }
          disabled={toOwnSite}
          disabledTip={OWN_SITE_PRICE_TIP}
        />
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
