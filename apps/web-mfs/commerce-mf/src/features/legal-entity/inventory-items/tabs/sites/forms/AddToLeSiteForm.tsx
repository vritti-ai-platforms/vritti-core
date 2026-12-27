import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { useWorkspaceCurrency } from '@vritti/quantum-ui/hooks';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { replenishmentSections } from '@/components/inventory-items/replenishmentSections';
import { StockLevelsFormPreview } from '@/components/inventory-items/StockLevelsPreview';
import { valuationSection } from '@/components/inventory-items/valuationSection';
import { useAddToLeSite, useLeValuationDefault } from '@/hooks/legal-entity/inventory-items';
import type { InventoryTracking } from '@/schemas/inventory-items';
import { startingValuationPayload } from '@/schemas/item-valuation';
import {
  type AddToLeSiteFormData,
  type AddToLeSiteFormValues,
  buildAddToLeSiteSchema,
  ReplenishmentMethodValues,
  replenishmentLevelBounds,
  replenishmentPayload,
} from '@/schemas/site-items';
import { PurchasingGroupSelector } from '@/selectors/purchasing-group';
import { SiteSelector } from '@/selectors/site';

interface AddToLeSiteFormProps {
  inventoryItemId: string;
  // The site to add it to, when the dialog is opened from its row; otherwise one that does not carry it is picked
  siteId?: string;
  uomSymbol: string;
  // Whether the item's primary unit can be split; levels are whole numbers when it cannot
  allowDecimal: boolean;
  tracking: InventoryTracking;
  onSuccess: () => void;
  onCancel: () => void;
}

// Adds the item to one of the legal entity's sites that does not carry it, which lets that site buy and stock it; such a
// site holds none of the item, so the preview starts from nothing on hand
export const AddToLeSiteForm: React.FC<AddToLeSiteFormProps> = ({
  inventoryItemId,
  siteId,
  uomSymbol,
  allowDecimal,
  tracking,
  onSuccess,
  onCancel,
}) => {
  const defaultPriceControl = useLeValuationDefault().data?.defaultPriceControl;
  const form = useForm<AddToLeSiteFormValues, unknown, AddToLeSiteFormData>({
    resolver: (values, context, options) =>
      zodResolver(
        buildAddToLeSiteSchema(
          { safetyStock: values.safetyStock, reorderPoint: values.reorderPoint, allowDecimal },
          defaultPriceControl,
        ),
      )(values, context, options),
    defaultValues: {
      siteId,
      replenishment: ReplenishmentMethodValues.REORDER_POINT,
      safetyStock: 0,
      reorderPoint: null,
      maxStock: null,
      valuedPerBatch: false,
    },
  });
  const [replenishment, safetyStock, reorderPoint, priceControl] = useWatch({
    control: form.control,
    name: ['replenishment', 'safetyStock', 'reorderPoint', 'priceControl'],
  });
  const workspaceCurrency = useWorkspaceCurrency();

  const addMutation = useAddToLeSite(inventoryItemId, { onSuccess });

  return (
    <Form
      form={form}
      schema={buildAddToLeSiteSchema({ safetyStock, reorderPoint, allowDecimal })}
      mutation={addMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        siteId: data.siteId,
        data: {
          ...replenishmentPayload(data),
          ...startingValuationPayload(data),
          purchasingGroupId: data.purchasingGroupId ?? undefined,
        },
      })}
    >
      <div className="flex flex-col gap-6">
        {!siteId && (
          <FormSection
            title="Site"
            description="Only the sites that do not carry this item yet."
            contentClassName="block"
          >
            <SiteSelector name="siteId" notCarryingItemId={inventoryItemId} />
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
        {replenishmentSections({
          inventoryItemId,
          replenishment,
          uomSymbol,
          bounds: replenishmentLevelBounds({ safetyStock, reorderPoint, allowDecimal }),
          preview: (
            <StockLevelsFormPreview
              control={form.control}
              inventoryItemId={inventoryItemId}
              onHand={0}
              uomSymbol={uomSymbol}
            />
          ),
        })}
        {valuationSection({
          uomSymbol,
          currencyCode: workspaceCurrency,
          tracking,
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
