import { Button } from '@vritti/quantum-ui/Button';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import { DatePicker } from '@vritti/quantum-ui/Date';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import Decimal from '@vritti/quantum-ui/decimal';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import type { QuantityUnit } from '@vritti/quantum-ui/QuantityField';
import { Switch } from '@vritti/quantum-ui/Switch';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { FreeQtyPreview } from '@/components/FreeQtyPreview';
import { useBatchUnit } from '@/components/inventory-items/useBatchUnit';
import { useItemUnits } from '@/components/inventory-items/useItemUnits';
import { pricedByContentField } from '@/components/prices/pricedByContentField';
import { enteredUnitPrice, pricedPerSymbol } from '@/schemas/batch-size';
import {
  buildUpdatePurchaseAllocationSchema,
  type PurchaseAllocation,
  type PurchaseDetail,
  type PurchaseItem,
  type UpdatePurchaseAllocationFormData,
} from '@/schemas/purchases';
import { computeFreeQty } from '@/utils/freeQty';
import type { ProcessingPurchasesBinding } from '../bindings';
import { AllocationPreview } from './AllocationPreview';
import { AllocationQuantityField } from './AllocationQuantityField';
import { allocationCaps, allocationLimit, schemeInUnit } from './allocationCaps';
import { useLatestOrderDate } from './useLatestOrderDate';

interface EditAllocationDialogProps {
  binding: ProcessingPurchasesBinding;
  purchase: PurchaseDetail;
  item: Pick<PurchaseItem, 'id' | 'inventoryItemId' | 'siteId' | 'primaryQty' | 'allocatedPrimaryQty'> & {
    sourcingRulesRequired: boolean;
  };
  allocation: PurchaseAllocation;
  onSuccess: () => void;
  onCancel: () => void;
}

// Changes an allocation's unit, quantity, price or scheme while its item is not released, raising it no further than the
// item still needs beyond its other allocations save rounding up to a whole unit; an allocation to a site of ours is a
// stock transfer, with no price or scheme
export const EditAllocationDialog: React.FC<EditAllocationDialogProps> = ({
  binding,
  purchase,
  item,
  allocation,
  onSuccess,
  onCancel,
}) => {
  // What the item's other allocations cover: its allocated total, free goods included, less this allocation's
  const otherPrimaryQty = new Decimal(item.allocatedPrimaryQty)
    .minus(allocation.primaryUomQty)
    .minus(allocation.freePrimaryQty)
    .toNumber();
  const isInternal = !!allocation.supplyingSite;
  // Where the site's rules require supplier items, or the supplier is a site of ours, only the units it sells or offers
  // the item in, and the one the allocation is in though it no longer does
  const uomIds = useMemo(
    () => (item.sourcingRulesRequired || isInternal ? [...allocation.soldUomIds, allocation.uomId] : undefined),
    [item.sourcingRulesRequired, isInternal, allocation.soldUomIds, allocation.uomId],
  );
  // The item's units it may be bought in, which the form's rules and caps work with
  const units = useItemUnits(item.inventoryItemId, uomIds);
  const { data: orderMultiples } = binding.processing.usePurchaseItemOrderMultiples(
    purchase.id,
    item.id,
    allocation.supplierId,
  );
  const limit = allocationLimit(item.primaryQty, otherPrimaryQty, orderMultiples);
  const form = useForm<UpdatePurchaseAllocationFormData>({
    resolver: zodResolver(
      buildUpdatePurchaseAllocationSchema({ units: units.allowedUnits, primaryUnitId: units.primaryUnitId }, limit),
    ),
    defaultValues: {
      uomId: allocation.uomId,
      primaryQty: allocation.primaryUomQty,
      ...(allocation.isPriced ? enteredUnitPrice(allocation) : { pricedByContent: false }),
      hasScheme: allocation.hasScheme,
      schemeBuyQty: allocation.schemeBuyQty ?? undefined,
      schemeFreeQty: allocation.schemeFreeQty ?? undefined,
      orderDate: allocation.orderDate,
    },
  });
  const latestOrderDate = useLatestOrderDate(item.siteId);
  const updateMutation = binding.processing.useUpdateAllocation({ onSuccess });
  const [hasScheme, uomId, primaryQty, schemeBuyQty, schemeFreeQty, pricedByContent] = useWatch({
    control: form.control,
    name: ['hasScheme', 'uomId', 'primaryQty', 'schemeBuyQty', 'schemeFreeQty', 'pricedByContent'],
  });
  const batchUnit = useBatchUnit(item.inventoryItemId);
  const caps = allocationCaps(units, {
    uomId,
    primaryQty,
    limit,
    scheme: { hasScheme, schemeBuyQty, schemeFreeQty },
  });

  const pricedPer = pricedPerSymbol(batchUnit, pricedByContent, caps.anchor?.symbol);

  // Orders in another unit: a price per the old unit is cleared and the scheme counted in the new one, cleared when it
  // does not come to whole units there (a quoted price and scheme stay, their unit cannot change)
  const handleUnitChange = (unit: QuantityUnit, previousUnit: QuantityUnit | undefined) => {
    if (purchase.quotationsRequired) return;
    form.setValue('unitPrice', undefined, { shouldDirty: true });
    if (!hasScheme) return;
    const moved = schemeInUnit({ buyQty: schemeBuyQty, freeQty: schemeFreeQty }, previousUnit, unit);
    form.setValue('hasScheme', moved !== null, { shouldDirty: true });
    form.setValue('schemeBuyQty', moved?.buyQty, { shouldDirty: true });
    form.setValue('schemeFreeQty', moved?.freeQty, { shouldDirty: true });
  };

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      fieldMapping={{ uomId: 'primaryQty' }}
      transformSubmit={(data) => {
        const unitPrice = data.unitPrice?.value ? data.unitPrice : null;
        const schemeBuyQty = data.hasScheme ? (data.schemeBuyQty ?? null) : null;
        const schemeFreeQty = data.hasScheme ? (data.schemeFreeQty ?? null) : null;
        const isSchemeChanged =
          schemeBuyQty !== (allocation.schemeBuyQty ?? null) || schemeFreeQty !== (allocation.schemeFreeQty ?? null);
        const orderDate = data.orderDate || null;
        return {
          id: purchase.id,
          allocationId: allocation.id,
          primaryQty: data.primaryQty,
          ...(data.uomId !== allocation.uomId ? { uomId: data.uomId } : {}),
          ...(!isInternal && isPriceChanged(unitPrice, data.pricedByContent, allocation)
            ? unitPrice === null
              ? { unitPrice }
              : { unitPrice, pricedByContent: data.pricedByContent }
            : {}),
          ...(!isInternal && isSchemeChanged ? { schemeBuyQty, schemeFreeQty } : {}),
          ...(orderDate !== allocation.orderDate ? { orderDate } : {}),
        };
      }}
    >
      <AllocationPreview
        inventoryItemId={item.inventoryItemId}
        neededPrimaryQty={item.primaryQty}
        allocatedPrimaryQty={otherPrimaryQty}
        primaryQty={primaryQty}
        freePrimaryQty={caps.freePrimaryQty}
        unitId={uomId}
      />
      {!isInternal && (
        <FormSection title="Free Goods Scheme" contentClassName="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-3">
            <Switch
              name="hasScheme"
              label="Free goods scheme"
              disabled={purchase.quotationsRequired}
              description={
                purchase.quotationsRequired ? 'Set by the quotation' : 'Supplier ships bonus units on this item.'
              }
            />
          </div>
          {hasScheme && (
            <>
              <TextField
                name="schemeBuyQty"
                label="Buy"
                description={caps.anchor ? `In ${caps.anchor.symbol}` : undefined}
                type="number"
                integer
                positive
                placeholder="e.g. 9"
                disabled={purchase.quotationsRequired}
              />
              <TextField
                name="schemeFreeQty"
                label="Get Free"
                type="number"
                integer
                positive
                placeholder="e.g. 1"
                disabled={purchase.quotationsRequired}
              />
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
          caps={caps}
          onUnitChange={handleUnitChange}
        />
        {!isInternal && (
          <CurrencyField
            name="unitPrice"
            label="Unit Price"
            currencyCode={allocation.unitPrice.currency}
            disabled={purchase.quotationsRequired}
            description={
              purchase.quotationsRequired ? 'Set by the quotation' : pricedPer ? `Per ${pricedPer}` : undefined
            }
          />
        )}
        {!isInternal && batchUnit && (
          <div className="sm:col-span-2">
            {pricedByContentField(batchUnit, {
              disabled: purchase.quotationsRequired,
              disabledTip: 'Set by the quotation',
            })}
          </div>
        )}
        <DatePicker name="orderDate" label="Order Date" maxDate={latestOrderDate} clearable />
      </FormSection>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save Allocation
        </Button>
      </DialogActions>
    </Form>
  );
};

// Whether the price entered differs from the allocation's own, an empty price standing for no price
function isPriceChanged(
  unitPrice: { currency: CurrencyCode; value: string | number } | null,
  pricedByContent: boolean,
  allocation: Pick<PurchaseAllocation, 'isPriced' | 'unitPrice' | 'contentPrice'>,
): boolean {
  const current = allocation.isPriced ? enteredUnitPrice(allocation) : null;
  if (unitPrice === null || current === null) return unitPrice !== current;
  return (
    pricedByContent !== current.pricedByContent ||
    unitPrice.currency !== current.unitPrice.currency ||
    String(unitPrice.value) !== String(current.unitPrice.value)
  );
}
