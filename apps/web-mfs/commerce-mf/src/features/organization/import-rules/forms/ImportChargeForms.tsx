import { Button } from '@vritti/quantum-ui/Button';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { useOrgCountryCode, useWorkspaceCurrency } from '@vritti/quantum-ui/hooks';
import { Select } from '@vritti/quantum-ui/Select';
import { Switch } from '@vritti/quantum-ui/Switch';
import { countryCurrency, ISOCountrySelector } from '@vritti/quantum-ui/selects/iso-country';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useCreateImportCharge, useUpdateImportCharge } from '@/hooks/organization/import-rules';
import {
  type CreateImportChargeFormData,
  createImportChargeSchema,
  IMPORT_CHARGE_KIND_OPTIONS,
  type ImportCharge,
  importChargePayload,
  type UpdateImportChargeFormData,
  updateImportChargeSchema,
} from '@/schemas/import-rules';
import { ImportChargeSelector } from '@/selectors/import-charge';

interface FormActions {
  onSuccess: () => void;
  onCancel: () => void;
}

interface HowItIsWorkedOutOptions {
  countryCode: string | undefined;
  chargeId?: string;
  currencyCode: ReturnType<typeof useWorkspaceCurrency>;
}

// The fields saying how a charge is worked out; a plain fragment so <Form> wires each field by name
function howItIsWorkedOut({ countryCode, chargeId, currencyCode }: HowItIsWorkedOutOptions) {
  return (
    <>
      <FormSection title="How It Is Worked Out">
        <TextField
          name="sequence"
          label="Place"
          type="number"
          integer
          positive
          placeholder="e.g. 10"
          description="Charges are worked out from the lowest place up"
        />
        <ImportChargeSelector
          key={countryCode}
          name="baseChargeIds"
          label="Also Charged On"
          placeholder={countryCode ? 'Other charges' : 'Pick the country first'}
          description="Charges with a lower place"
          countryCode={countryCode}
          excludeId={chargeId}
          disabled={!countryCode}
          multiple
          clearable
        />
        <Switch
          name="onCustomsValue"
          label="Charged on the Customs Value"
          description="Off when it is charged only on other charges"
        />
        <Switch
          name="appliesToAllGoods"
          label="Charged on All Goods"
          description="Goods with no tariff are reported as missing one, instead of being free of it"
        />
        <CurrencyField name="minimumAmount" label="Minimum per Import" defaultCurrencyCode={currencyCode} />
        <CurrencyField name="maximumAmount" label="Maximum per Import" defaultCurrencyCode={currencyCode} />
      </FormSection>
      <FormSection title="Use">
        <Switch
          name="isRecoverable"
          label="Recoverable"
          description="It comes back from the tax authority, so it stays out of the cost of stock"
        />
        <Switch name="isActive" label="Active" description="Inactive charges are left out of new imports" />
      </FormSection>
    </>
  );
}

// Adds a duty, import tax or fee a country charges on imports
export const AddImportChargeForm: React.FC<FormActions> = ({ onSuccess, onCancel }) => {
  const orgCountryCode = useOrgCountryCode();
  const workspaceCurrency = useWorkspaceCurrency();
  const form = useForm<CreateImportChargeFormData>({
    resolver: zodResolver(createImportChargeSchema),
    defaultValues: {
      countryCode: orgCountryCode,
      code: '',
      name: '',
      onCustomsValue: true,
      baseChargeIds: [],
      appliesToAllGoods: true,
      isRecoverable: false,
      isActive: true,
    },
  });
  const countryCode = useWatch({ control: form.control, name: 'countryCode' });
  const createMutation = useCreateImportCharge({ onSuccess });

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        countryCode: data.countryCode,
        code: data.code,
        ...importChargePayload(data),
      })}
    >
      <div className="flex flex-col gap-6">
        <FormSection title="Charge">
          <ISOCountrySelector name="countryCode" onChange={() => form.setValue('baseChargeIds', [])} />
          <Select name="kind" label="Kind" placeholder="Select kind" options={IMPORT_CHARGE_KIND_OPTIONS} />
          <TextField name="name" label="Name" placeholder="e.g. Basic Customs Duty" />
          <TextField name="code" label="Code" placeholder="e.g. basic-customs-duty" />
        </FormSection>
        {howItIsWorkedOut({
          countryCode,
          currencyCode: (countryCode && countryCurrency(countryCode)) || workspaceCurrency,
        })}
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add Charge
        </Button>
      </DialogActions>
    </Form>
  );
};

// Changes how a charge is worked out; its country and code stay
export const EditImportChargeForm: React.FC<FormActions & { charge: ImportCharge }> = ({
  charge,
  onSuccess,
  onCancel,
}) => {
  const workspaceCurrency = useWorkspaceCurrency();
  const form = useForm<UpdateImportChargeFormData>({
    resolver: zodResolver(updateImportChargeSchema),
    defaultValues: {
      name: charge.name,
      kind: charge.kind,
      sequence: charge.sequence,
      onCustomsValue: charge.onCustomsValue,
      baseChargeIds: charge.baseCharges.map((base) => base.id),
      appliesToAllGoods: charge.appliesToAllGoods,
      isRecoverable: charge.isRecoverable,
      minimumAmount: charge.minimumAmount ?? undefined,
      maximumAmount: charge.maximumAmount ?? undefined,
      isActive: charge.isActive,
    },
  });
  const updateMutation = useUpdateImportCharge({ onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: charge.id, data: importChargePayload(data) })}
    >
      <div className="flex flex-col gap-6">
        <FormSection title="Charge">
          <TextField name="name" label="Name" placeholder="e.g. Basic Customs Duty" />
          <Select name="kind" label="Kind" placeholder="Select kind" options={IMPORT_CHARGE_KIND_OPTIONS} />
        </FormSection>
        {howItIsWorkedOut({
          countryCode: charge.countryCode,
          chargeId: charge.id,
          currencyCode: countryCurrency(charge.countryCode) || workspaceCurrency,
        })}
      </div>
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
