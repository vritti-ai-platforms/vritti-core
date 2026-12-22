import { Button } from '@vritti/quantum-ui/Button';
import { DatePicker } from '@vritti/quantum-ui/Date';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import Decimal from '@vritti/quantum-ui/decimal';
import { Form } from '@vritti/quantum-ui/Form';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { ItemQuantityField } from '@/components/inventory-items/ItemQuantityField';
import { SiteStockCell } from '@/components/inventory-items/SiteStockCell';
import { addingQuantity } from '@/components/inventory-items/stock-level-bar/addingQuantity';
import { useInventoryItemUnits } from '@/hooks/organization/inventory-items';
import type { SiteInventoryItemFields } from '@/schemas/inventory-items';
import { type AddPurchaseItemFormData, buildAddPurchaseItemSchema, type PurchaseDetail } from '@/schemas/purchases';
import { InventoryItemSelector } from '@/selectors/inventory-item';
import { SiteSelector } from '@/selectors/site';
import { isProcessing, type PurchasesBinding } from '../bindings';
import { isBuying, ownerSite } from '../purchaseState';
import { useLatestOrderDate } from './useLatestOrderDate';

interface AddPurchaseItemDialogProps {
  binding: PurchasesBinding;
  purchase: PurchaseDetail;
  onSuccess: () => void;
  onCancel: () => void;
}

// Adds an item the purchase does not have yet, in its primary unit; the picker leaves out the items already on it. A
// purchasing organization picks the site the item is needed at and may set its order date; a purchase a site raised is
// for that site, shown fixed in the picker
export const AddPurchaseItemDialog: React.FC<AddPurchaseItemDialogProps> = ({
  binding,
  purchase,
  onSuccess,
  onCancel,
}) => {
  // The picked item's stock at the purchase's site against its levels there, from the picker's option; with a reorder
  // point the quantity starts at what tops it up to the maximum stock once what is already on order arrives
  const [stock, setStock] = useState<SiteInventoryItemFields | null>(null);
  const owningSite = ownerSite(purchase);
  const form = useForm<AddPurchaseItemFormData>({
    resolver: (values, context, options) =>
      zodResolver(
        buildAddPurchaseItemSchema({ allowDecimal: stock?.allowDecimal ?? true, requiresSite: binding.spansSites }),
      )(values, context, options),
    defaultValues: { notes: '', ...(owningSite ? { siteId: owningSite.id } : {}) },
  });
  const [pickedSiteId, inventoryItemId, primaryQty] = useWatch({
    control: form.control,
    name: ['siteId', 'inventoryItemId', 'primaryQty'],
  });
  // A site's own purchase is for the site that raised it
  const siteId = binding.spansSites ? pickedSiteId : owningSite?.id;
  const setsOrderDate = isProcessing(binding) && isBuying(purchase);
  // The quantity being entered, drawn on the item's stock gauge after what is already on order; the item's units, which
  // the quantity field loads too, turn it into the display unit
  const { data: units } = useInventoryItemUnits(inventoryItemId);
  const adding = useMemo(
    () => (stock && units ? addingQuantity(stock, primaryQty, units) : undefined),
    [stock, units, primaryQty],
  );
  const latestOrderDate = useLatestOrderDate(siteId);
  const addMutation = binding.useAddItem({ onSuccess });

  return (
    <Form
      form={form}
      schema={buildAddPurchaseItemSchema({
        allowDecimal: stock?.allowDecimal ?? true,
        requiresSite: binding.spansSites,
      })}
      mutation={addMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        id: purchase.id,
        ...(binding.spansSites ? { siteId: data.siteId } : {}),
        inventoryItemId: data.inventoryItemId,
        primaryQty: data.primaryQty,
        neededBy: data.neededBy || undefined,
        ...(setsOrderDate ? { defaultOrderDate: data.defaultOrderDate || undefined } : {}),
        notes: data.notes.trim() || undefined,
      })}
    >
      {binding.spansSites && (
        <SiteSelector
          name="siteId"
          label="Site"
          description={
            owningSite
              ? 'The site that raised the purchase; its stock shows below'
              : 'The site the item is needed at; its stock shows below'
          }
          disabled={owningSite !== null}
          disabledTip="A purchase raised by a site holds items for that site only"
          onOptionSelect={() => {
            form.resetField('inventoryItemId');
            setStock(null);
          }}
        />
      )}
      <InventoryItemSelector
        name="inventoryItemId"
        label="Item"
        mode="atSite"
        siteId={siteId}
        disabled={!siteId}
        notOnPurchaseId={purchase.id}
        onOptionSelect={(option) => {
          const site = option.additionals;
          setStock(site);
          if (site.maxStock === null) {
            form.resetField('primaryQty');
            return;
          }
          const shortfall = new Decimal(site.maxStock)
            .minus(site.onHand)
            .minus(site.onPoPrimaryQty)
            .minus(site.requestedPrimaryQty)
            .plus(site.committedPrimaryQty);
          const toMax = site.allowDecimal ? shortfall : shortfall.ceil();
          if (toMax.gt(0)) form.setValue('primaryQty', toMax.toNumber(), { shouldValidate: true });
          else form.resetField('primaryQty');
        }}
      />
      {stock && (
        <div className="rounded-lg border bg-muted/30 px-4 pt-2 pb-1">
          <SiteStockCell stock={stock} uomSymbol={stock.uomSymbol} adding={adding} onOtherPurchases />
        </div>
      )}
      <ItemQuantityField name="primaryQty" label="Quantity" inventoryItemId={inventoryItemId} positive nonZero />
      <div className="grid grid-cols-2 gap-4">
        <DatePicker name="neededBy" label="Needed By" />
        {setsOrderDate && <DatePicker name="defaultOrderDate" label="Order Date" maxDate={latestOrderDate} clearable />}
      </div>
      <TextArea name="notes" label="Notes" />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add Item
        </Button>
      </DialogActions>
    </Form>
  );
};
