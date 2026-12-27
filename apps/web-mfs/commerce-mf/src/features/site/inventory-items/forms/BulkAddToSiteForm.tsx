import { Button } from '@vritti/quantum-ui/Button';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { useWorkspaceCurrency } from '@vritti/quantum-ui/hooks';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type { AxiosError } from 'axios';
import type React from 'react';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { useBulkAddToSite } from '@/hooks/site/inventory-items';
import {
  type BulkAddPricedItem,
  type BulkAddToSiteFormData,
  type BulkAddToSiteFormValues,
  type BulkAddToSiteItem,
  buildBulkAddToSiteSchema,
} from '@/schemas/site-items';
import { PurchasingGroupSelector } from '@/selectors/purchasing-group';

// For a bulk add whose items all come priced, or need no price
export const NO_PRICED_ITEMS: BulkAddPricedItem[] = [];

interface BulkAddToSiteFormProps {
  // The items to add, each with how the site restocks it
  items: BulkAddToSiteItem[];
  // The items whose starting price is typed here: those added at a standard price that came without one
  pricedItems: BulkAddPricedItem[];
  onSuccess: () => void;
  // Told when the site refused the request, to show each refused item's reason where the item is
  onRefused?: (error: AxiosError) => void;
  onCancel: () => void;
}

// Adds items the current site does not carry yet, each restocked as given and bought by the chosen purchasing group
export const BulkAddToSiteForm: React.FC<BulkAddToSiteFormProps> = ({
  items,
  pricedItems,
  onSuccess,
  onRefused,
  onCancel,
}) => {
  const currencyCode = useWorkspaceCurrency();
  const schema = useMemo(
    () => buildBulkAddToSiteSchema(pricedItems.map((item) => item.inventoryItemId)),
    [pricedItems],
  );
  const form = useForm<BulkAddToSiteFormValues, unknown, BulkAddToSiteFormData>({
    resolver: zodResolver(schema),
    defaultValues: { prices: {} },
  });

  const addMutation = useBulkAddToSite({ onSuccess, onError: onRefused });

  return (
    <Form
      form={form}
      schema={schema}
      mutation={addMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        purchasingGroupId: data.purchasingGroupId ?? undefined,
        items: items.map((item) => {
          const valuationPrice = data.prices[item.inventoryItemId];
          return valuationPrice ? { ...item, valuationPrice } : item;
        }),
      })}
    >
      <PurchasingGroupSelector
        name="purchasingGroupId"
        clearable
        selectFirst
        description="The desk that buys them at the site; the organization's default group when left empty"
      />
      {pricedItems.map((item) => (
        <CurrencyField
          key={item.inventoryItemId}
          name={`prices.${item.inventoryItemId}`}
          label={`${item.name} — Standard Price Per ${item.uomSymbol}`}
          currencyCode={currencyCode}
        />
      ))}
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
