import { Button } from '@vritti/quantum-ui/Button';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import { DatePicker } from '@vritti/quantum-ui/Date';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { useWorkspaceCurrency, useWorkspaceTimeZone } from '@vritti/quantum-ui/hooks';
import { Select } from '@vritti/quantum-ui/Select';
import { ISOCountrySelector } from '@vritti/quantum-ui/selects/iso-country';
import { TextField } from '@vritti/quantum-ui/TextField';
import { isoTodayDate } from '@vritti/quantum-ui/timezone';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useCreateImportTariff, useUpdateImportTariff } from '@/hooks/organization/import-rules';
import {
  type CreateImportTariffFormData,
  createImportTariffSchema,
  IMPORT_TARIFF_CALCULATION_OPTIONS,
  type ImportTariff,
  type ImportTariffCalculation,
  ImportTariffCalculationValues,
  importTariffPayload,
  tariffParts,
  type UpdateImportTariffFormData,
  updateImportTariffSchema,
} from '@/schemas/import-rules';
import { ImportChargeSelector } from '@/selectors/import-charge';
import { UomSelector } from '@/selectors/uom';

interface FormActions {
  onSuccess: () => void;
  onCancel: () => void;
}

// A tariff's goods, rate and dates; a plain fragment so <Form> wires each field by name
function tariffFields(
  calculation: ImportTariffCalculation | undefined,
  currencyCode: ReturnType<typeof useWorkspaceCurrency>,
) {
  const parts = tariffParts(calculation);
  return (
    <>
      <FormSection title="Goods">
        <TextField
          name="commodityCode"
          label="Commodity Code"
          placeholder="e.g. 8413 11"
          description="Covers every code starting with it; leave empty for every code"
        />
        <ISOCountrySelector
          name="originCountryCode"
          label="Made In"
          placeholder="Anywhere"
          description="Only where goods from one country are charged differently"
          clearable
        />
      </FormSection>
      <FormSection title="Rate">
        <Select name="calculation" label="Calculation" options={IMPORT_TARIFF_CALCULATION_OPTIONS} />
        {parts.percent && (
          <TextField name="percent" label="Percentage" type="number" decimals={4} min={0} placeholder="e.g. 7.5" />
        )}
        {parts.amount && <CurrencyField name="amount" label="Amount per Unit" defaultCurrencyCode={currencyCode} />}
        {parts.amount && <UomSelector name="uomId" label="Per" placeholder="e.g. Kilogram" />}
      </FormSection>
      <FormSection title="Dates">
        <DatePicker name="validFrom" label="Valid From" />
        <DatePicker name="validTo" label="Valid To" />
      </FormSection>
    </>
  );
}

// Adds what a charge comes to for some goods from a day on
export const AddImportTariffForm: React.FC<FormActions> = ({ onSuccess, onCancel }) => {
  const today = isoTodayDate(useWorkspaceTimeZone());
  const workspaceCurrency = useWorkspaceCurrency();
  const form = useForm<CreateImportTariffFormData>({
    resolver: zodResolver(createImportTariffSchema),
    defaultValues: { commodityCode: '', calculation: ImportTariffCalculationValues.PERCENT, validFrom: today },
  });
  const calculation = useWatch({ control: form.control, name: 'calculation' });
  const createMutation = useCreateImportTariff({ onSuccess });

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({ chargeId: data.chargeId, ...importTariffPayload(data) })}
    >
      <div className="flex flex-col gap-6">
        <FormSection title="Charge" contentClassName="block">
          <ImportChargeSelector name="chargeId" />
        </FormSection>
        {tariffFields(calculation, workspaceCurrency)}
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add Tariff
        </Button>
      </DialogActions>
    </Form>
  );
};

// Corrects a tariff; it stays with its charge
export const EditImportTariffForm: React.FC<FormActions & { tariff: ImportTariff }> = ({
  tariff,
  onSuccess,
  onCancel,
}) => {
  const workspaceCurrency = useWorkspaceCurrency();
  const form = useForm<UpdateImportTariffFormData>({
    resolver: zodResolver(updateImportTariffSchema),
    defaultValues: {
      commodityCode: tariff.commodityCode ?? '',
      originCountryCode: tariff.originCountryCode ?? undefined,
      calculation: tariff.calculation,
      percent: tariff.percent ?? undefined,
      amount: tariff.amount ?? undefined,
      uomId: tariff.uomId ?? undefined,
      validFrom: tariff.validFrom,
      validTo: tariff.validTo ?? undefined,
    },
  });
  const calculation = useWatch({ control: form.control, name: 'calculation' });
  const updateMutation = useUpdateImportTariff({ onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: tariff.id, data: importTariffPayload(data) })}
    >
      <div className="flex flex-col gap-6">{tariffFields(calculation, workspaceCurrency)}</div>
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
