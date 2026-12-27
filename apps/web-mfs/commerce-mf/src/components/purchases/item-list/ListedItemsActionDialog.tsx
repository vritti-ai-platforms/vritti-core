import { Alert } from '@vritti/quantum-ui/Alert';
import { Button } from '@vritti/quantum-ui/Button';
import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { useWorkspaceCurrency, useWorkspaceTimeZone } from '@vritti/quantum-ui/hooks';
import { uniq } from '@vritti/quantum-ui/lodash';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { TextField } from '@vritti/quantum-ui/TextField';
import { Typography } from '@vritti/quantum-ui/Typography';
import { isoTodayDate } from '@vritti/quantum-ui/timezone';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type { AxiosError } from 'axios';
import type React from 'react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { ExchangeRateUsageValues, useProposedExchangeRates } from '@/hooks/shared/useProposedExchangeRate';
import {
  type PurchaseItemListRow,
  type ReleasePurchaseItemsFormData,
  releasePurchaseItemsSchema,
} from '@/schemas/purchases';
import { ratioOfRate } from '@/utils/exchangeRatio';
import type { ProcessingPurchasesBinding } from '../bindings';

const RATE_REQUIRED_LABEL = 'Exchange Rate Required';

type FieldError = { field: string; message: string };

interface ListedItemsActionDialogProps {
  binding: ProcessingPurchasesBinding;
  rows: PurchaseItemListRow[];
  onSuccess: () => void;
  onCancel: () => void;
}

// The rate inputs and refusals a release or an order from the item list shows: rates for the picked rows' foreign
// currencies once the server asks for one, and each picked row it refused with why
function useListedActionErrors(rows: PurchaseItemListRow[], idField: 'itemIds' | 'allocationIds') {
  const leCurrencyCode = useWorkspaceCurrency();
  const form = useForm<ReleasePurchaseItemsFormData>({
    resolver: zodResolver(releasePurchaseItemsSchema),
    defaultValues: { exchangeRates: [] },
  });
  const [rateCurrencies, setRateCurrencies] = useState<CurrencyCode[]>([]);
  const today = isoTodayDate(useWorkspaceTimeZone());
  // Each rate starts from the organization's rate in force, until another is typed
  const proposedRates = useProposedExchangeRates(
    ExchangeRateUsageValues.PURCHASING,
    rateCurrencies.map((currencyCode) => ({ from: currencyCode, to: leCurrencyCode })),
    today,
  );
  useEffect(() => {
    proposedRates.forEach((rate, index) => {
      const name = `exchangeRates.${index}.rate` as const;
      if (rate === undefined || form.getValues(name) !== undefined || form.getFieldState(name).isDirty) return;
      form.setValue(name, rate);
    });
  }, [proposedRates, form]);
  const [refusals, setRefusals] = useState<FieldError[]>([]);
  const rowKey = (row: PurchaseItemListRow) => (idField === 'itemIds' ? row.purchaseItemId : row.allocationId);

  // Shows rate inputs when a rate is missing and lists the rows refused
  function onError(error: AxiosError) {
    const data = error.response?.data as { label?: string; errors?: FieldError[] } | undefined;
    if (data?.label === RATE_REQUIRED_LABEL) {
      const currencies = uniq(
        rows.flatMap((row) => (row.currencyCode && row.currencyCode !== leCurrencyCode ? [row.currencyCode] : [])),
      ).sort();
      const given = form.getValues('exchangeRates');
      form.reset({
        exchangeRates: currencies.map(
          (currencyCode) => given.find((rate) => rate.currencyCode === currencyCode) ?? { currencyCode },
        ),
      });
      setRateCurrencies(currencies);
    }
    setRefusals((data?.errors ?? []).filter((item) => item.field.startsWith(`${idField}.`)));
  }

  // The picked rows a refusal names, as "item (supplier, purchase)"
  function rowNames(field: string): string {
    const id = field.slice(idField.length + 1);
    return uniq(
      rows
        .filter((row) => rowKey(row) === id)
        .map((row) =>
          [row.inventoryItemName, `(${[row.supplierName, row.purchaseNumber].filter(Boolean).join(', ')})`].join(' '),
        ),
    ).join(', ');
  }

  // Refusals are listed by the alert rather than on a field; a missing rate shows above the actions
  const fieldMapping: Record<string, string> = {
    exchangeRates: 'root',
    ...Object.fromEntries(rows.map((row) => [`${idField}.${rowKey(row)}`, 'refusals'])),
  };

  const refusalAlert =
    refusals.length > 0 ? (
      <Alert
        variant="destructive"
        title={`${pluralize('picked row', refusals.length, true)} can't go`}
        description={
          <ul className="list-disc pl-4">
            {refusals.map((refusal) => (
              <li key={refusal.field}>{`${rowNames(refusal.field)}: ${refusal.message}`}</li>
            ))}
          </ul>
        }
      />
    ) : null;

  const rateFields = rateCurrencies.map((currencyCode, index) => (
    <TextField
      key={currencyCode}
      name={`exchangeRates.${index}.rate`}
      label={`1 ${currencyCode} in ${leCurrencyCode}`}
      description="The rate a new draft purchase order is made at"
      type="number"
      positive
      nonZero
      placeholder="e.g. 83.25"
    />
  ));

  return { form, onError, fieldMapping, refusalAlert, rateFields };
}

// The rates given, or none when no input is shown
function ratesOf(data: ReleasePurchaseItemsFormData) {
  return data.exchangeRates.length > 0
    ? data.exchangeRates.map((rate) => ({ ...rate, rate: ratioOfRate(rate.rate) }))
    : undefined;
}

// Releases the picked rows' items across their purchases: each joins its suppliers' draft POs at its purchase's site,
// direct types wait to be received
export const ReleaseListedItemsDialog: React.FC<ListedItemsActionDialogProps> = ({
  binding,
  rows,
  onSuccess,
  onCancel,
}) => {
  const { form, onError, fieldMapping, refusalAlert, rateFields } = useListedActionErrors(rows, 'itemIds');
  const releaseMutation = binding.processing.itemList.useRelease({ onSuccess, onError });
  const itemIds = uniq(rows.map((row) => row.purchaseItemId));
  const purchaseCount = uniq(rows.map((row) => row.purchaseId)).length;

  return (
    <Form
      form={form}
      mutation={releaseMutation}
      onCancel={onCancel}
      fieldMapping={fieldMapping}
      transformSubmit={(data) => ({ purchaseItemIds: itemIds, exchangeRates: ratesOf(data) })}
    >
      <Typography variant="body2" intent="muted">
        {`${pluralize('item', itemIds.length, true)} on ${pluralize('purchase', purchaseCount, true)} are released for ordering. What their suppliers order on purchase orders joins each supplier's draft purchase order at the purchase's site, one per currency; suppliers received directly wait for a direct receipt.`}
      </Typography>
      {refusalAlert}
      {rateFields}
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Releasing...">
          {`Release ${pluralize('item', itemIds.length, true)}`}
        </Button>
      </DialogActions>
    </Form>
  );
};

// Puts what the picked allocations still have to order onto their suppliers' open draft POs, making one where none is
// open
export const OrderListedItemsDialog: React.FC<ListedItemsActionDialogProps> = ({
  binding,
  rows,
  onSuccess,
  onCancel,
}) => {
  const { form, onError, fieldMapping, refusalAlert, rateFields } = useListedActionErrors(rows, 'allocationIds');
  const orderMutation = binding.processing.itemList.useOrder({ onSuccess, onError });
  const allocationIds = rows.flatMap((row) => (row.allocationId ? [row.allocationId] : []));
  const supplierCount = uniq(rows.map((row) => row.supplierId)).length;

  return (
    <Form
      form={form}
      mutation={orderMutation}
      onCancel={onCancel}
      fieldMapping={fieldMapping}
      transformSubmit={(data) => ({ allocationIds, exchangeRates: ratesOf(data) })}
    >
      <Typography variant="body2" intent="muted">
        {`What ${pluralize('allocation', allocationIds.length, true)} of ${pluralize('supplier', supplierCount, true)} still have to order joins each supplier's open draft purchase order at the purchase's site in its currency; a draft is made where none is open. Review and send the drafts from Purchase Orders.`}
      </Typography>
      {refusalAlert}
      {rateFields}
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add to Draft PO
        </Button>
      </DialogActions>
    </Form>
  );
};
