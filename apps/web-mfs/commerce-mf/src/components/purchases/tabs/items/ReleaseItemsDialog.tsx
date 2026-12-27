import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { useWorkspaceTimeZone } from '@vritti/quantum-ui/hooks';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { Skeleton } from '@vritti/quantum-ui/Skeleton';
import { TextField } from '@vritti/quantum-ui/TextField';
import { isoTodayDate } from '@vritti/quantum-ui/timezone';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { ExchangeRateUsageValues, useProposedExchangeRates } from '@/hooks/shared/useProposedExchangeRate';
import {
  type PurchaseDetail,
  type PurchaseItemTableRow,
  type PurchaseReleasePreview,
  type ReleasePurchaseItemsFormData,
  releasePurchaseItemsSchema,
} from '@/schemas/purchases';
import { ratioOfRate } from '@/utils/exchangeRatio';
import type { ProcessingPurchasesBinding } from '../../bindings';
import { ReleasePreviewSummary, releasedIds } from '../../release/ReleasePreviewSummary';

type ReleasedItem = Pick<PurchaseItemTableRow, 'id' | 'inventoryItemName' | 'siteId' | 'siteName'>;

interface ReleaseItemsDialogProps {
  binding: ProcessingPurchasesBinding;
  purchase: PurchaseDetail;
  items: ReleasedItem[];
  onSuccess: () => void;
  onCancel: () => void;
}

// Releases the picked items for ordering once their preview is in: it shows which draft POs and draft stock transfers
// they join or make, the items left waiting for a direct receipt and what keeps any back
export const ReleaseItemsDialog: React.FC<ReleaseItemsDialogProps> = ({
  binding,
  purchase,
  items,
  onSuccess,
  onCancel,
}) => {
  const { data: preview } = binding.processing.usePurchaseReleasePreview(
    purchase.id,
    items.map((item) => item.id),
  );
  if (!preview) {
    return (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }
  return (
    <ReleaseItemsForm
      binding={binding}
      purchase={purchase}
      items={items}
      preview={preview}
      onSuccess={onSuccess}
      onCancel={onCancel}
    />
  );
};

interface ReleaseItemsFormProps extends ReleaseItemsDialogProps {
  preview: PurchaseReleasePreview;
}

// The names of the items with the given ids, as one line
function itemNames(items: ReleasedItem[], ids: string[]): string {
  return items
    .filter((item) => ids.includes(item.id))
    .map((item) => item.inventoryItemName)
    .join(', ');
}

// The preview and a rate for each currency pair a new draft PO needs (a supplier's currency into its site's legal
// entity's); only the items nothing keeps back are
// released
const ReleaseItemsForm: React.FC<ReleaseItemsFormProps> = ({
  binding,
  purchase,
  items,
  preview,
  onSuccess,
  onCancel,
}) => {
  const blockedIds = releasedIds(preview, 'item').blocked;
  // The name of the site a draft is for, from the picked items at it
  const siteName = (siteId: string) => items.find((item) => item.siteId === siteId)?.siteName;
  const releasable = items.filter((item) => !blockedIds.includes(item.id));
  const form = useForm<ReleasePurchaseItemsFormData>({
    resolver: zodResolver(releasePurchaseItemsSchema),
    defaultValues: {
      exchangeRates: preview.ratesNeeded.map(({ currencyCode, toCurrencyCode }) => ({ currencyCode, toCurrencyCode })),
    },
  });
  const today = isoTodayDate(useWorkspaceTimeZone());
  // Each rate starts from the organization's rate in force, until another is typed
  const proposedRates = useProposedExchangeRates(
    ExchangeRateUsageValues.PURCHASING,
    preview.ratesNeeded.map(({ currencyCode, toCurrencyCode }) => ({ from: currencyCode, to: toCurrencyCode })),
    today,
  );
  useEffect(() => {
    proposedRates.forEach((rate, index) => {
      const name = `exchangeRates.${index}.rate` as const;
      if (rate === undefined || form.getValues(name) !== undefined || form.getFieldState(name).isDirty) return;
      form.setValue(name, rate);
    });
  }, [proposedRates, form]);
  const releaseMutation = binding.processing.useReleaseItems({ onSuccess });

  return (
    <Form
      form={form}
      mutation={releaseMutation}
      onCancel={onCancel}
      // A refusal names the item it refuses; it shows above the actions, as the items are not fields here
      fieldMapping={Object.fromEntries(items.map((item) => [`itemIds.${item.id}`, 'root']))}
      transformSubmit={(data) => ({
        id: purchase.id,
        itemIds: releasable.map((item) => item.id),
        exchangeRates:
          data.exchangeRates.length > 0
            ? data.exchangeRates.map((rate) => ({ ...rate, rate: ratioOfRate(rate.rate) }))
            : undefined,
      })}
    >
      <ReleasePreviewSummary
        preview={preview}
        unit="item"
        siteName={siteName}
        namesOf={(ids) => itemNames(items, ids)}
      />
      {preview.ratesNeeded.map(({ currencyCode, toCurrencyCode }, index) => (
        <TextField
          key={`${currencyCode}-${toCurrencyCode}`}
          name={`exchangeRates.${index}.rate`}
          label={`1 ${currencyCode} in ${toCurrencyCode}`}
          description="The rate the new draft purchase order is made at"
          type="number"
          positive
          nonZero
          placeholder="e.g. 83.25"
        />
      ))}
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button
          type="submit"
          loadingText="Releasing..."
          disabled={releasable.length === 0}
          disabledTip="Nothing picked can be released yet."
        >
          {`Release ${pluralize('item', releasable.length, true)}`}
        </Button>
      </DialogActions>
    </Form>
  );
};
