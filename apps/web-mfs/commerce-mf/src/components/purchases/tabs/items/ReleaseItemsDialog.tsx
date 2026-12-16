import { Alert } from '@vritti/quantum-ui/Alert';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { Skeleton } from '@vritti/quantum-ui/Skeleton';
import { TextField } from '@vritti/quantum-ui/TextField';
import { Typography } from '@vritti/quantum-ui/Typography';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import {
  type PurchaseDetail,
  type PurchaseItemTableRow,
  PurchaseReleaseDraftKindValues,
  type PurchaseReleaseOrderDraft,
  type PurchaseReleasePreview,
  type PurchaseReleaseTransferDraft,
  type ReleasePurchaseItemsFormData,
  releasePurchaseItemsSchema,
} from '@/schemas/purchases';
import type { ProcessingPurchasesBinding } from '../../bindings';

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
  const blockedIds = preview.blockers.map((blocker) => blocker.itemId);
  const orderDrafts = preview.drafts.filter(
    (draft): draft is PurchaseReleaseOrderDraft => draft.kind === PurchaseReleaseDraftKindValues.PURCHASE_ORDER,
  );
  const transferDrafts = preview.drafts.filter(
    (draft): draft is PurchaseReleaseTransferDraft => draft.kind === PurchaseReleaseDraftKindValues.STOCK_TRANSFER,
  );
  // The name of the site a draft is for, from the picked items at it
  const siteName = (siteId: string) => items.find((item) => item.siteId === siteId)?.siteName;
  const releasable = items.filter((item) => !blockedIds.includes(item.id));
  const form = useForm<ReleasePurchaseItemsFormData>({
    resolver: zodResolver(releasePurchaseItemsSchema),
    defaultValues: {
      exchangeRates: preview.ratesNeeded.map(({ currencyCode, toCurrencyCode }) => ({ currencyCode, toCurrencyCode })),
    },
  });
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
        exchangeRates: data.exchangeRates.length > 0 ? data.exchangeRates : undefined,
      })}
    >
      {orderDrafts.length > 0 && (
        <div className="flex flex-col gap-2">
          <Typography variant="body2" className="font-medium">
            Draft purchase orders
          </Typography>
          {orderDrafts.map((draft) => (
            <div
              key={`${draft.siteId}-${draft.supplierId}-${draft.purchasingGroupId}-${draft.currencyCode}`}
              className="flex flex-col gap-1 rounded-lg border bg-card p-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{draft.supplierName}</span>
                <Badge variant="secondary">{siteName(draft.siteId)}</Badge>
                <Badge variant="outline">{draft.currencyCode}</Badge>
                {draft.isNew ? (
                  <Badge variant="info">New draft</Badge>
                ) : (
                  <Badge variant="secondary">{`Joins ${draft.poNumber}`}</Badge>
                )}
                {draft.needsRate && <Badge variant="warning">Needs a rate</Badge>}
              </div>
              <Typography variant="caption" intent="muted">
                {`${pluralize('item', draft.itemIds.length, true)}: ${itemNames(items, draft.itemIds)}`}
              </Typography>
            </div>
          ))}
        </div>
      )}
      {transferDrafts.length > 0 && (
        <div className="flex flex-col gap-2">
          <Typography variant="body2" className="font-medium">
            Draft stock transfers
          </Typography>
          {transferDrafts.map((draft) => (
            <div
              key={`${draft.siteId}-${draft.supplierId}-${draft.purchasingGroupId}`}
              className="flex flex-col gap-1 rounded-lg border bg-card p-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{draft.supplierName}</span>
                <Badge variant="secondary">{siteName(draft.siteId)}</Badge>
                {draft.isNew ? (
                  <Badge variant="info">New draft</Badge>
                ) : (
                  <Badge variant="secondary">{`Joins ${draft.transferNumber}`}</Badge>
                )}
              </div>
              <Typography variant="caption" intent="muted">
                {`${pluralize('item', draft.itemIds.length, true)}: ${itemNames(items, draft.itemIds)}`}
              </Typography>
            </div>
          ))}
          <Typography variant="caption" intent="muted">
            Request each transfer from Stock Transfers so the supplying site issues it.
          </Typography>
        </div>
      )}
      {preview.waitingItemIds.length > 0 && (
        <Alert
          variant="info"
          title={`${pluralize('item', preview.waitingItemIds.length, true)} wait for a direct receipt`}
          description={`${itemNames(items, preview.waitingItemIds)} — their suppliers are received directly or with their invoice, so they are ordered when the goods arrive.`}
        />
      )}
      {preview.blockers.length > 0 && (
        <Alert
          variant="destructive"
          title={`${pluralize('item', preview.blockers.length, true)} can't be released`}
          description={
            <ul className="list-disc pl-4">
              {preview.blockers.map((blocker) => (
                <li key={blocker.itemId}>
                  {`${itemNames(items, [blocker.itemId])}: ${[
                    ...blocker.problems,
                    ...blocker.missingLegalEntities.map(
                      (missing) => `${missing.supplierName} is not set up in the legal entity of the item's site`,
                    ),
                  ].join('; ')}`}
                </li>
              ))}
            </ul>
          }
        />
      )}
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
