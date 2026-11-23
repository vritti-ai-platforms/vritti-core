import { Button } from '@vritti/quantum-ui/Button';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { Switch } from '@vritti/quantum-ui/Switch';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { FreeQtyPreview } from '@/components/FreeQtyPreview';
import {
  buildUpdatePurchaseAllocationSchema,
  type PurchaseAllocation,
  type PurchaseDetail,
  type PurchaseItem,
  toOrderingQty,
  type UpdatePurchaseAllocationFormData,
} from '@/schemas/purchases';
import { computeFreeQty } from '@/utils/freeQty';
import type { PurchasesBinding } from '../bindings';
import { AllocationPreview } from './AllocationPreview';
import { AllocationQuantityField } from './AllocationQuantityField';
import { allocationCaps, useAllocationUnits } from './useAllocationUnits';

interface EditAllocationDialogProps {
  binding: PurchasesBinding;
  purchase: PurchaseDetail;
  item: Pick<PurchaseItem, 'inventoryItemId' | 'primaryQty' | 'allocatedPrimaryQty'> & {
    supplierItemsRequired: boolean;
  };
  allocation: PurchaseAllocation;
  onSuccess: () => void;
  onCancel: () => void;
}

// Changes an allocation's unit, quantity, price or scheme while its item is not released, raising it no further than the
// item still needs beyond its other allocations save rounding up to a whole unit
export const EditAllocationDialog: React.FC<EditAllocationDialogProps> = ({
  binding,
  purchase,
  item,
  allocation,
  onSuccess,
  onCancel,
}) => {
  const otherPrimaryQty = item.allocatedPrimaryQty - allocation.primaryUomQty;
  const units = useAllocationUnits({
    inventoryItemId: item.inventoryItemId,
    supplierId: allocation.supplierId,
    supplierItemsRequired: item.supplierItemsRequired,
    keptUomId: allocation.uomId,
  });
  const form = useForm<UpdatePurchaseAllocationFormData>({
    resolver: zodResolver(buildUpdatePurchaseAllocationSchema(units.rules)),
    defaultValues: {
      uomId: allocation.uomId,
      primaryQty: allocation.primaryUomQty,
      unitPrice: allocation.isPriced ? allocation.unitPrice : undefined,
      hasScheme: allocation.hasScheme,
      schemeBuyQty: allocation.schemeBuyQty ?? undefined,
      schemeFreeQty: allocation.schemeFreeQty ?? undefined,
    },
  });
  const updateMutation = binding.useUpdateAllocation({ onSuccess });
  const [hasScheme, uomId, primaryQty, schemeBuyQty, schemeFreeQty] = useWatch({
    control: form.control,
    name: ['hasScheme', 'uomId', 'primaryQty', 'schemeBuyQty', 'schemeFreeQty'],
  });
  const caps = allocationCaps(units, {
    uomId,
    primaryQty,
    neededPrimaryQty: item.primaryQty,
    otherPrimaryQty,
  });

  // Falls back to the default unit should the allocation's own unit not be among the item's units
  useEffect(() => {
    if (!units.defaultUnitId || units.rules.units.length === 0) return;
    if (units.rules.units.some((unit) => unit.id === uomId)) return;
    form.setValue('uomId', units.defaultUnitId);
  }, [form, units, uomId]);

  // Orders in the unit the quantity now reads in, clearing a price that was per the old unit (a quoted price stays, its
  // unit cannot change) and checking the quantity against it again once submitted
  const handleAnchorUnitChange = (nextUomId: string) => {
    if (nextUomId !== uomId && !purchase.quotationsRequired) {
      form.setValue('unitPrice', undefined, { shouldDirty: true });
    }
    form.setValue('uomId', nextUomId, { shouldDirty: true });
    if (form.formState.isSubmitted) void form.trigger('primaryQty');
  };

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      fieldMapping={{ uomQty: 'primaryQty', uomId: 'primaryQty' }}
      transformSubmit={(data) => {
        const unitPrice = data.unitPrice?.value ? data.unitPrice : null;
        const schemeBuyQty = data.hasScheme ? (data.schemeBuyQty ?? null) : null;
        const schemeFreeQty = data.hasScheme ? (data.schemeFreeQty ?? null) : null;
        const isSchemeChanged =
          schemeBuyQty !== (allocation.schemeBuyQty ?? null) || schemeFreeQty !== (allocation.schemeFreeQty ?? null);
        return {
          id: purchase.id,
          allocationId: allocation.id,
          uomQty: toOrderingQty(data.primaryQty, data.uomId, units.rules.units),
          ...(data.uomId !== allocation.uomId ? { uomId: data.uomId } : {}),
          ...(isPriceChanged(unitPrice, allocation) ? { unitPrice } : {}),
          ...(isSchemeChanged ? { schemeBuyQty, schemeFreeQty } : {}),
        };
      }}
    >
      <AllocationPreview
        inventoryItemId={item.inventoryItemId}
        neededPrimaryQty={item.primaryQty}
        allocatedPrimaryQty={otherPrimaryQty}
        primaryQty={primaryQty}
        unitId={uomId}
      />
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
          label="Unit Price (optional)"
          currencyCode={allocation.unitPrice.currency}
          disabled={purchase.quotationsRequired}
          description={
            purchase.quotationsRequired ? 'Set by the quotation' : caps.anchor ? `Per ${caps.anchor.symbol}` : undefined
          }
        />
      </FormSection>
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
  unitPrice: { currency: string; value: string | number } | null,
  allocation: Pick<PurchaseAllocation, 'isPriced' | 'unitPrice'>,
): boolean {
  const current = allocation.isPriced ? allocation.unitPrice : null;
  if (unitPrice === null || current === null) return unitPrice !== current;
  return unitPrice.currency !== current.currency || String(unitPrice.value) !== String(current.value);
}
