import { Button } from '@vritti/quantum-ui/Button';
import { type CurrencyCode, isCurrencyCode } from '@vritti/quantum-ui/currency';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { CurrencySelector } from '@vritti/quantum-ui/selects/currency';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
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
  onSuccess: () => void;
  onCancel: () => void;
}

// Changes a rate the PO already has: every line priced in that currency is converted again, and the total follows
export const ChangeConversionRateDialog: React.FC<ChangeConversionRateDialogProps> = ({
  binding,
  purchaseOrder,
  onSuccess,
  onCancel,
}) => {
  const currencies = Object.keys(purchaseOrder.conversionRates).filter(isCurrencyCode);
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
        description={`Every ${currencyCode} line on this PO is converted again at it`}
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
