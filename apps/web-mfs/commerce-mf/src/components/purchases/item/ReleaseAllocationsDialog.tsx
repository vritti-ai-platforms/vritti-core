import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { type Formatters, useFormatters, useWorkspaceTimeZone } from '@vritti/quantum-ui/hooks';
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
  type PurchaseItemAllocationRow,
  type PurchaseItemView,
  type PurchaseReleasePreview,
  type ReleasePurchaseItemsFormData,
  releasePurchaseItemsSchema,
} from '@/schemas/purchases';
import { ratioOfRate } from '@/utils/exchangeRatio';
import type { ProcessingPurchasesBinding } from '../bindings';
import { ReleasePreviewSummary, releasedIds } from '../release/ReleasePreviewSummary';

type ReleasedAllocation = Pick<PurchaseItemAllocationRow, 'id' | 'supplierName' | 'uomQty' | 'uomSymbol'>;

interface ReleaseAllocationsDialogProps {
  binding: ProcessingPurchasesBinding;
  purchase: PurchaseDetail;
  item: Pick<PurchaseItemView, 'siteId' | 'siteName'>;
  allocations: ReleasedAllocation[];
  onSuccess: () => void;
  onCancel: () => void;
}

// Releases the picked allocations on their own once their preview is in: it shows which draft POs they join or make,
// the allocations left waiting for a direct receipt and what keeps any back
export const ReleaseAllocationsDialog: React.FC<ReleaseAllocationsDialogProps> = (props) => {
  const { data: preview } = props.binding.processing.usePurchaseAllocationReleasePreview(
    props.purchase.id,
    props.allocations.map((allocation) => allocation.id),
  );
  if (!preview) {
    return (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }
  return <ReleaseAllocationsForm {...props} preview={preview} />;
};

interface ReleaseAllocationsFormProps extends ReleaseAllocationsDialogProps {
  preview: PurchaseReleasePreview;
}

// The picked allocations with the given ids, each as its supplier and quantity, as one line
function allocationNames(allocations: ReleasedAllocation[], ids: string[], fmt: Formatters): string {
  return allocations
    .filter((allocation) => ids.includes(allocation.id))
    .map(
      (allocation) => `${allocation.supplierName} (${fmt.number(allocation.uomQty).primary} ${allocation.uomSymbol})`,
    )
    .join(', ');
}

// The preview and a rate for each currency pair a new draft PO needs; only the allocations nothing keeps back are
// released
const ReleaseAllocationsForm: React.FC<ReleaseAllocationsFormProps> = ({
  binding,
  purchase,
  item,
  allocations,
  preview,
  onSuccess,
  onCancel,
}) => {
  const fmt = useFormatters();
  const blockedIds = releasedIds(preview, 'allocation').blocked;
  const releasable = allocations.filter((allocation) => !blockedIds.includes(allocation.id));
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
  const releaseMutation = binding.processing.useReleaseAllocations({ onSuccess });

  return (
    <Form
      form={form}
      mutation={releaseMutation}
      onCancel={onCancel}
      // A refusal names the allocation it refuses; it shows above the actions, as the allocations are not fields here
      fieldMapping={Object.fromEntries(allocations.map((allocation) => [`allocationIds.${allocation.id}`, 'root']))}
      transformSubmit={(data) => ({
        id: purchase.id,
        allocationIds: releasable.map((allocation) => allocation.id),
        exchangeRates:
          data.exchangeRates.length > 0
            ? data.exchangeRates.map((rate) => ({ ...rate, rate: ratioOfRate(rate.rate) }))
            : undefined,
      })}
    >
      <ReleasePreviewSummary
        preview={preview}
        unit="allocation"
        siteName={(siteId) => (siteId === item.siteId ? item.siteName : undefined)}
        namesOf={(ids) => allocationNames(allocations, ids, fmt)}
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
          {`Release ${pluralize('allocation', releasable.length, true)}`}
        </Button>
      </DialogActions>
    </Form>
  );
};
