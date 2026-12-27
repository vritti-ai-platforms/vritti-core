import { Button } from '@vritti/quantum-ui/Button';
import { type CurrencyCode, isCurrencyCode } from '@vritti/quantum-ui/currency';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { uniq } from '@vritti/quantum-ui/lodash';
import { CurrencySelector } from '@vritti/quantum-ui/selects/currency';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { ExchangeRateUsageValues, useProposedExchangeRate } from '@/hooks/shared/useProposedExchangeRate';
import {
  type PurchaseOrderDetail,
  type SetPurchaseOrderConversionRateFormData,
  setPurchaseOrderConversionRateSchema,
} from '@/schemas/purchase-orders';
import { rateOfRatio, ratioOfRate } from '@/utils/exchangeRatio';
import type { PurchaseOrdersBinding } from '../bindings';

interface ChangeConversionRateDialogProps {
  binding: PurchaseOrdersBinding;
  purchaseOrder: PurchaseOrderDetail;
  // A currency the PO has no rate from yet, to set its first: one a delivery cost waits for
  currencyCode?: CurrencyCode;
  onSuccess: () => void;
  onCancel: () => void;
}

// Sets a rate from another currency into the PO's: everything on the order in that currency is converted again, and
// the totals follow
export const ChangeConversionRateDialog: React.FC<ChangeConversionRateDialogProps> = ({
  binding,
  purchaseOrder,
  currencyCode: newCurrencyCode,
  onSuccess,
  onCancel,
}) => {
  const kept = Object.keys(purchaseOrder.conversionRates).filter(isCurrencyCode);
  const currencies = newCurrencyCode ? uniq([newCurrencyCode, ...kept]) : kept;
  const [first] = currencies;
  // What one unit of a currency is worth on the order, as its form shows it
  const storedRateOf = (currencyCode: CurrencyCode) => {
    const ratio = purchaseOrder.conversionRates[currencyCode];
    return ratio ? rateOfRatio(ratio) : undefined;
  };
  const form = useForm<SetPurchaseOrderConversionRateFormData>({
    resolver: zodResolver(setPurchaseOrderConversionRateSchema),
    defaultValues: { currencyCode: first, rate: storedRateOf(first) },
  });
  const currencyCode = useWatch({ control: form.control, name: 'currencyCode' });
  // A currency with no rate on the order starts from the organization's rate on the order date, until one is typed
  const proposedRate = useProposedExchangeRate(
    ExchangeRateUsageValues.PURCHASING,
    {
      from: currencyCode && !purchaseOrder.conversionRates[currencyCode] ? currencyCode : undefined,
      to: purchaseOrder.currencyCode,
    },
    purchaseOrder.orderDate,
  );
  useEffect(() => {
    if (proposedRate === undefined || form.getFieldState('rate').isDirty) return;
    form.setValue('rate', proposedRate);
  }, [proposedRate, form]);
  const mutation = binding.useSetConversionRate({ onSuccess });

  return (
    <Form
      form={form}
      mutation={mutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        id: purchaseOrder.id,
        currencyCode: data.currencyCode,
        rate: ratioOfRate(data.rate),
      })}
    >
      <CurrencySelector
        name="currencyCode"
        includeCodes={currencies}
        disabled={currencies.length < 2}
        onOptionSelect={(option) => {
          const rate = option && isCurrencyCode(option.value) ? storedRateOf(option.value) : undefined;
          if (rate !== undefined) form.setValue('rate', rate);
        }}
      />
      <TextField
        name="rate"
        label={`1 ${currencyCode} in ${purchaseOrder.currencyCode}`}
        type="number"
        placeholder="e.g. 83.25"
        positive
        nonZero
        description={`Everything in ${currencyCode} on this PO is converted again at it`}
      />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save Rate
        </Button>
      </DialogActions>
    </Form>
  );
};
