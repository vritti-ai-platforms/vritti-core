import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { useWorkspaceCurrency } from '@vritti/quantum-ui/hooks';
import { SingleSelectRow } from '@vritti/quantum-ui/Select';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { replenishmentSections } from '@/components/inventory-items/replenishmentSections';
import { StockLevelsFormPreview } from '@/components/inventory-items/StockLevelsPreview';
import { valuationSection } from '@/components/inventory-items/valuationSection';
import { useAddToSite, useSiteValuationDefault } from '@/hooks/site/inventory-items';
import { useSiteId } from '@/hooks/site/useSiteId';
import type { SiteStockTableItemData } from '@/schemas/inventory-items';
import { startingValuationPayload } from '@/schemas/item-valuation';
import {
  type AddToSiteFormData,
  type AddToSiteFormValues,
  buildAddToSiteSchema,
  ReplenishmentMethodValues,
  replenishmentLevelBounds,
  replenishmentPayload,
} from '@/schemas/site-items';
import { InventoryItemSelector } from '@/selectors/inventory-item';
import { PurchasingGroupSelector } from '@/selectors/purchasing-group';

interface AddToSiteFormProps {
  // The item to add, when the dialog is opened from its row; otherwise one is picked
  item?: SiteStockTableItemData;
  onSuccess: () => void;
  onCancel: () => void;
}

// Adds an item the current site does not carry, with how the site replenishes it, which lets the site buy and stock it
export const AddToSiteForm: React.FC<AddToSiteFormProps> = ({ item, onSuccess, onCancel }) => {
  // The item's primary unit and tracking: the row's, or the picked option's once one is picked
  const [unit, setUnit] = useState(
    item && { uomSymbol: item.uomSymbol, allowDecimal: item.uomAllowDecimal, tracking: item.tracking },
  );
  const defaultPriceControl = useSiteValuationDefault().data?.defaultPriceControl;
  const form = useForm<AddToSiteFormValues, unknown, AddToSiteFormData>({
    resolver: (values, context, options) =>
      zodResolver(
        buildAddToSiteSchema(
          {
            safetyStock: values.safetyStock,
            reorderPoint: values.reorderPoint,
            allowDecimal: unit?.allowDecimal ?? false,
          },
          defaultPriceControl,
        ),
      )(values, context, options),
    defaultValues: {
      inventoryItemId: item?.id,
      replenishment: ReplenishmentMethodValues.REORDER_POINT,
      safetyStock: 0,
      reorderPoint: null,
      maxStock: null,
      valuedPerBatch: false,
    },
  });
  const [replenishment, inventoryItemId, safetyStock, reorderPoint, priceControl] = useWatch({
    control: form.control,
    name: ['replenishment', 'inventoryItemId', 'safetyStock', 'reorderPoint', 'priceControl'],
  });
  const workspaceCurrency = useWorkspaceCurrency();

  const siteId = useSiteId();
  const addMutation = useAddToSite({ onSuccess });

  return (
    <Form
      form={form}
      schema={buildAddToSiteSchema(
        { safetyStock, reorderPoint, allowDecimal: unit?.allowDecimal ?? false },
        defaultPriceControl,
      )}
      mutation={addMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        inventoryItemId: data.inventoryItemId,
        data: {
          ...replenishmentPayload(data),
          ...startingValuationPayload(data),
          purchasingGroupId: data.purchasingGroupId ?? undefined,
        },
      })}
    >
      <div className="flex flex-col gap-6">
        {!item && (
          <FormSection title="Item" description="Only the items this site does not carry yet." contentClassName="block">
            <InventoryItemSelector
              name="inventoryItemId"
              notAtSiteId={siteId}
              fieldKeys={{ descriptionKey: 'sku', additionalKeys: 'uomSymbol,allowDecimal,tracking' }}
              renderOption={({ option, selected, onSelect }) => (
                <SingleSelectRow
                  name={option.label}
                  description={option.description}
                  selected={selected}
                  onSelect={onSelect}
                />
              )}
              onOptionSelect={(option) => setUnit(option.additionals)}
            />
          </FormSection>
        )}
        <FormSection title="Buying" contentClassName="block">
          <PurchasingGroupSelector
            name="purchasingGroupId"
            clearable
            selectFirst
            description="The desk that buys it at the site; the organization's default group when left empty"
          />
        </FormSection>
        {unit !== undefined &&
          replenishmentSections({
            inventoryItemId,
            replenishment,
            uomSymbol: unit.uomSymbol,
            bounds: replenishmentLevelBounds({ safetyStock, reorderPoint, allowDecimal: unit.allowDecimal }),
            preview: (
              <StockLevelsFormPreview
                control={form.control}
                inventoryItemId={inventoryItemId}
                onHand={item?.onHand ?? 0}
                uomSymbol={unit.uomSymbol}
              />
            ),
          })}
        {unit !== undefined &&
          valuationSection({
            uomSymbol: unit.uomSymbol,
            currencyCode: workspaceCurrency,
            tracking: unit.tracking,
            priceControl,
            defaultPriceControl,
          })}
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add to Site
        </Button>
      </DialogActions>
    </Form>
  );
};
