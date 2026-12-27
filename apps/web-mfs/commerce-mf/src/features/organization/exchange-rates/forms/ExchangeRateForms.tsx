import { Button } from '@vritti/quantum-ui/Button';
import { useContextState } from '@vritti/quantum-ui/ContextBar';
import { DatePicker } from '@vritti/quantum-ui/Date';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { useWorkspaceTimeZone } from '@vritti/quantum-ui/hooks';
import { CurrencySelector } from '@vritti/quantum-ui/selects/currency';
import { TextField } from '@vritti/quantum-ui/TextField';
import { isoTodayDate } from '@vritti/quantum-ui/timezone';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useCreateExchangeRate, useUpdateExchangeRate } from '@/hooks/organization/exchange-rates';
import {
  type CreateExchangeRateFormData,
  createExchangeRateSchema,
  type ExchangeRate,
  type UpdateExchangeRateFormData,
  updateExchangeRateSchema,
} from '@/schemas/exchange-rates';
import { type ExchangeRateTypeOption, ExchangeRateTypeSelector } from '@/selectors/exchange-rate-type';
import { rateOfRatio, ratioOfRate } from '@/utils/exchangeRatio';

interface AddExchangeRateFormProps {
  onSuccess: () => void;
  onCancel: () => void;
}

// Adds a rate of a rate type from a day on: what one unit of a currency is worth in another
export const AddExchangeRateForm: React.FC<AddExchangeRateFormProps> = ({ onSuccess, onCancel }) => {
  const today = isoTodayDate(useWorkspaceTimeZone());
  const form = useForm<CreateExchangeRateFormData>({
    resolver: zodResolver(createExchangeRateSchema),
    defaultValues: { validFrom: today },
  });
  const typePicker = useContextState<ExchangeRateTypeOption>({});
  const reference = typePicker.selectedOption?.additionals.referenceCurrencyCode;
  const [from, to] = useWatch({ control: form.control, name: ['fromCurrencyCode', 'toCurrencyCode'] });
  const addMutation = useCreateExchangeRate({ onSuccess });

  return (
    <Form
      form={form}
      mutation={addMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        rateTypeId: data.rateTypeId,
        fromCurrencyCode: data.fromCurrencyCode,
        toCurrencyCode: data.toCurrencyCode,
        validFrom: data.validFrom,
        ...ratioOfRate(data.rate),
      })}
    >
      <ExchangeRateTypeSelector
        name="rateTypeId"
        context={typePicker}
        selectFirst
        clearable={false}
        description={reference ? `Every rate of this type is against ${reference}` : undefined}
      />
      <CurrencySelector name="fromCurrencyCode" label="From" placeholder="e.g. USD" />
      <CurrencySelector name="toCurrencyCode" label="To" placeholder="e.g. INR" />
      <TextField
        name="rate"
        label={from && to ? `1 ${from} in ${to}` : 'Rate'}
        type="number"
        positive
        placeholder="e.g. 83.25"
      />
      <DatePicker name="validFrom" label="Valid From" />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add Rate
        </Button>
      </DialogActions>
    </Form>
  );
};

interface EditExchangeRateFormProps {
  rate: ExchangeRate;
  onSuccess: () => void;
  onCancel: () => void;
}

// Corrects what a rate says; to change it from a later day, add a new rate instead
export const EditExchangeRateForm: React.FC<EditExchangeRateFormProps> = ({ rate, onSuccess, onCancel }) => {
  const form = useForm<UpdateExchangeRateFormData>({
    resolver: zodResolver(updateExchangeRateSchema),
    defaultValues: { rate: rateOfRatio(rate) },
  });
  const updateMutation = useUpdateExchangeRate({ onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: rate.id, data: ratioOfRate(data.rate) })}
    >
      <TextField
        name="rate"
        label={`1 ${rate.fromCurrencyCode} in ${rate.toCurrencyCode}`}
        type="number"
        positive
        placeholder="e.g. 83.25"
      />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save Changes
        </Button>
      </DialogActions>
    </Form>
  );
};
