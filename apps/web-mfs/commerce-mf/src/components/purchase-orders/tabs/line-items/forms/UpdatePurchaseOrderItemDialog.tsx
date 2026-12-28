import { Button } from '@vritti/quantum-ui/Button';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import type { CurrencyValue } from '@vritti/quantum-ui/currency';
import { DatePicker } from '@vritti/quantum-ui/Date';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { parse } from '@vritti/quantum-ui/date-fns';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { Switch } from '@vritti/quantum-ui/Switch';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useEffect, useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { FreeQtyPreview } from '@/components/FreeQtyPreview';
import { useBatchUnit } from '@/components/inventory-items/useBatchUnit';
import { pricedByContentField } from '@/components/prices/pricedByContentField';
import { enteredUnitPrice, pricedPerSymbol } from '@/schemas/batch-size';
import {
  buildUpdatePurchaseOrderItemSchema,
  OWN_SITE_PRICE_TIP,
  type PurchaseOrderDetail,
  type PurchaseOrderItemData,
  type UpdatePurchaseOrderItemFormData,
} from '@/schemas/purchase-orders';
import { InventoryItemMrpSelector } from '@/selectors/inventory-item-mrp';
import { rateOfRatio } from '@/utils/exchangeRatio';
import { computeFreeQty } from '@/utils/freeQty';
import type { PurchaseOrdersBinding } from '../../../bindings';
import { ConversionPreview } from '../../../ConversionPreview';
import { lineControlsSection } from './lineControlsSection';

interface UpdatePurchaseOrderItemDialogProps {
  binding: PurchaseOrdersBinding;
  purchaseOrder: PurchaseOrderDetail;
  item: PurchaseOrderItemData;
  onSuccess: () => void;
  onCancel: () => void;
}

// Changes a line's quantity, price, scheme, confirmation, invoicing, delivery date or tax date; a line quoted in another of the supplier's
// currencies is edited as quoted
export const UpdatePurchaseOrderItemDialog: React.FC<UpdatePurchaseOrderItemDialogProps> = ({
  binding,
  purchaseOrder,
  item,
  onSuccess,
  onCancel,
}) => {
  const toOwnSite = purchaseOrder.supplyingSiteId !== null;
  const schema = useMemo(
    () =>
      buildUpdatePurchaseOrderItemSchema({
        orderDate: purchaseOrder.orderDate,
        minQty: item.receivedQty,
        toOwnSite,
        decimals: item.orderUomDecimals,
      }),
    [purchaseOrder.orderDate, item.receivedQty, toOwnSite, item.orderUomDecimals],
  );
  const form = useForm<UpdatePurchaseOrderItemFormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      uomQty: item.uomQty,
      ...lineEntry(item),
      isEstimatedPrice: item.isEstimatedPrice,
      confirmation: item.confirmation,
      invoicing: item.invoicing,
      mrpId: item.mrpId,
      mrp: item.mrp ?? undefined,
      schemeBuyQty: item.schemeBuyQty ?? undefined,
      schemeFreeQty: item.schemeFreeQty ?? undefined,
      hasScheme: item.hasScheme,
      expectedDeliveryDate: item.expectedDeliveryDate,
      followPoTaxDate: !item.isTaxDateOverridden,
      taxDate: item.taxDate,
    },
  });
  const fmt = useFormatters();
  const deliveryNumbers = item.inboundDeliveryNumbers;
  const followPoTaxDate = form.watch('followPoTaxDate');
  const mutation = binding.useUpdateItem({ onSuccess });
  const hasScheme = form.watch('hasScheme');
  const unitPrice = form.watch('unitPrice');
  const sourceCurrency = item.sourceUnitPrice?.currency;
  const sourceRate = sourceCurrency ? purchaseOrder.conversionRates[sourceCurrency] : undefined;
  const priceCurrency = sourceCurrency ?? purchaseOrder.currencyCode;
  const [mrpId, isEstimatedPrice, invoicing, pricedByContent] = useWatch({
    control: form.control,
    name: ['mrpId', 'isEstimatedPrice', 'invoicing', 'pricedByContent'],
  });
  const batchUnit = useBatchUnit(item.inventoryItemId);
  const pricedPer = pricedPerSymbol(batchUnit, pricedByContent, undefined);
  const priceLabel = pricedPer ? `Price per ${pricedPer}` : 'Unit Price';
  const mrpChanged = mrpId !== undefined && mrpId !== item.mrpId;
  const { data: defaults } = binding.useItemDefaults(
    purchaseOrder.id,
    mrpChanged ? item.inventoryItemId : undefined,
    item.uomId,
    mrpId,
  );

  // Prices the line again for a newly picked MRP, when the supplier's price for it is in the line's currency
  useEffect(() => {
    if (!defaults?.unitPrice || defaults.unitPrice.currency !== priceCurrency) return;
    const entered = enteredUnitPrice({ unitPrice: defaults.unitPrice, contentPrice: defaults.contentPrice });
    form.setValue('unitPrice', entered.unitPrice);
    form.setValue('pricedByContent', entered.pricedByContent);
    form.setValue('schemeBuyQty', defaults.schemeBuyQty ?? undefined);
    form.setValue('schemeFreeQty', defaults.schemeFreeQty ?? undefined);
    form.setValue('hasScheme', defaults.schemeBuyQty != null && defaults.schemeFreeQty != null);
  }, [defaults, form, priceCurrency]);

  const freeQtyPreview = computeFreeQty(
    form.watch('uomQty'),
    form.watch('schemeBuyQty'),
    form.watch('schemeFreeQty'),
    hasScheme,
  );

  return (
    <Form
      form={form}
      mutation={mutation}
      resetOnSuccess={false}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        id: purchaseOrder.id,
        itemId: item.id,
        uomQty: data.uomQty,
        ...(toOwnSite
          ? {}
          : {
              unitPrice: data.unitPrice as CurrencyValue | undefined,
              pricedByContent: data.pricedByContent,
              confirmation: data.confirmation,
              invoicing: data.invoicing,
            }),
        isEstimatedPrice: data.isEstimatedPrice,
        ...(purchaseOrder.canAddItemMrps
          ? data.mrp?.value === item.mrp?.value
            ? {}
            : data.mrp
              ? { mrp: data.mrp as CurrencyValue }
              : { mrpId: null }
          : data.mrpId !== item.mrpId
            ? { mrpId: data.mrpId ?? null }
            : {}),
        schemeBuyQty: data.schemeBuyQty,
        schemeFreeQty: data.schemeFreeQty,
        hasScheme: data.hasScheme,
        expectedDeliveryDate: data.expectedDeliveryDate,
        ...(item.isTaxDateLocked
          ? {}
          : data.followPoTaxDate
            ? { followPoTaxDate: true }
            : { taxDate: data.taxDate ?? undefined }),
      })}
    >
      <FormSection title="Item">
        <DetailField label="Inventory Item" type="string" value={item.inventoryItemName} />
        <DetailField label="Unit" type="string" value={item.orderUomSymbol} mono />
        {purchaseOrder.canAddItemMrps ? (
          <CurrencyField
            name="mrp"
            label="MRP"
            placeholder="No MRP"
            currencyCode={purchaseOrder.currencyCode}
            disabled={item.receivedQty > 0}
            disabledTip="Goods were received against this line at its MRP"
          />
        ) : (
          <InventoryItemMrpSelector
            name="mrpId"
            label="MRP"
            placeholder="No MRP"
            clearable
            inventoryItemId={item.inventoryItemId}
            uomId={item.uomId}
            currencyCode={purchaseOrder.currencyCode}
            disabled={item.receivedQty > 0}
            disabledTip="Goods were received against this line at its MRP"
          />
        )}
      </FormSection>

      <FormSection title="Quantity & Price">
        <TextField
          name="uomQty"
          label="Quantity"
          type="number"
          placeholder="e.g. 500"
          positive
          decimals={item.orderUomDecimals}
        />
        <CurrencyField
          name="unitPrice"
          label={sourceCurrency ? `${priceLabel} (${sourceCurrency})` : priceLabel}
          currencyCode={priceCurrency}
          placeholder="Enter unit price"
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
        {sourceCurrency && (
          <ConversionPreview
            price={unitPrice}
            poCurrencyCode={purchaseOrder.currencyCode}
            rate={sourceRate ? rateOfRatio(sourceRate) : undefined}
          />
        )}
      </FormSection>

      {lineControlsSection({ toOwnSite, ordering: purchaseOrder.ordering, invoicing, isEstimatedPrice })}

      <FormSection
        title="Delivery"
        description={
          deliveryNumbers.length > 0
            ? `The line's own date; ${pluralize('inbound delivery', deliveryNumbers.length)} ${deliveryNumbers.join(', ')} keep their own dates.`
            : 'When the supplier is expected to deliver the line.'
        }
      >
        <DatePicker
          name="expectedDeliveryDate"
          label="Expected Delivery"
          minDate={parse(purchaseOrder.orderDate, 'yyyy-MM-dd', new Date())}
        />
      </FormSection>

      <FormSection
        title="Tax Date"
        description={
          followPoTaxDate
            ? `Follows the purchase order's tax date (${fmt.date(purchaseOrder.taxDate).primary}) and its later changes.`
            : 'This line sets its own tax date; it may be before the order date.'
        }
      >
        <Switch
          name="followPoTaxDate"
          label="Follow PO tax date"
          description="Off: this line sets its own"
          disabled={item.isTaxDateLocked}
          disabledTip="A posted goods receipt or a posted invoice counts this line, so its tax date is locked."
        />
        <DatePicker name="taxDate" label="Tax Date" disabled={followPoTaxDate || item.isTaxDateLocked} />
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
        <Button type="submit" loadingText="Updating...">
          Update Line Item
        </Button>
      </DialogActions>
    </Form>
  );
};

// The price the line was agreed at, in the currency it was quoted in
function lineEntry(
  item: Pick<PurchaseOrderItemData, 'unitPrice' | 'sourceUnitPrice' | 'contentPrice' | 'sourceContentUnitPrice'>,
): { unitPrice: CurrencyValue; pricedByContent: boolean } {
  if (item.sourceContentUnitPrice) return { unitPrice: item.sourceContentUnitPrice, pricedByContent: true };
  if (item.sourceUnitPrice) return { unitPrice: item.sourceUnitPrice, pricedByContent: false };
  return enteredUnitPrice(item);
}
