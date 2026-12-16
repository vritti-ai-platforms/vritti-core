import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { Select } from '@vritti/quantum-ui/Select';
import { Switch } from '@vritti/quantum-ui/Switch';
import { ISOCountrySelector } from '@vritti/quantum-ui/selects/iso-country';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import {
  OTHER_REGISTRATION_TYPE,
  type PartyRegistrationFormData,
  type PartyTaxRegistrationRow,
  partyRegistrationSchema,
  REGISTRATION_SCHEME_OPTIONS,
  registrationFormat,
  registrationTypeOptions,
} from '@/schemas/party-registrations';
import { JurisdictionSelector } from '@/selectors/jurisdiction';
import { RegistrationTypeSelector } from '@/selectors/registration-type';
import type { RegistrationsBinding } from '../../../bindings';

interface EditRegistrationDialogProps {
  partyId: string;
  binding: RegistrationsBinding;
  registration: PartyTaxRegistrationRow;
  onSuccess: () => void;
  onCancel: () => void;
}

export const EditRegistrationDialog: React.FC<EditRegistrationDialogProps> = ({
  partyId,
  binding,
  registration,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<PartyRegistrationFormData>({
    resolver: zodResolver(partyRegistrationSchema),
    defaultValues: {
      countryCode: registration.countryCode,
      jurisdictionId: registration.jurisdictionId,
      registrationNumber: registration.registrationNumber,
      registrationType: registration.registrationType,
      scheme: registration.scheme,
      isPrimary: registration.isPrimary,
      eInvoicingRequired: registration.eInvoicingRequired,
    },
  });
  const countryCode = useWatch({ control: form.control, name: 'countryCode' });
  const registrationType = useWatch({ control: form.control, name: 'registrationType' });
  const format = registrationType ? registrationFormat(countryCode, registrationType) : undefined;
  const isOther = registrationType === OTHER_REGISTRATION_TYPE;

  const updateMutation = binding.useUpdate(partyId, { onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={({ eInvoicingRequired, ...data }: PartyRegistrationFormData) => ({
        registrationId: registration.id,
        data: {
          ...data,
          jurisdictionId: data.registrationType === OTHER_REGISTRATION_TYPE ? (data.jurisdictionId ?? null) : null,
          ...(binding.eInvoicing ? { eInvoicingRequired } : {}),
        },
      })}
    >
      <div className="flex flex-col gap-6">
        <FormSection title="Tax registration">
          <ISOCountrySelector
            name="countryCode"
            onOptionSelect={(option) => {
              if (!option || option.value === countryCode) return;
              // The type and jurisdiction belong to the old country; the new country's first type takes over, and null
              // replaces the default jurisdiction so it cannot come back
              form.setValue('registrationType', String(registrationTypeOptions(String(option.value))[0].value));
              form.resetField('jurisdictionId', { defaultValue: null });
            }}
          />
          <RegistrationTypeSelector name="registrationType" countryCode={countryCode} />
          <TextField
            name="registrationNumber"
            label="Registration Number"
            placeholder={format ? `e.g. ${format.example}` : undefined}
          />
          {isOther && (
            <JurisdictionSelector name="jurisdictionId" label="Jurisdiction" country={countryCode} clearable />
          )}
          <Select
            name="scheme"
            label="Scheme"
            placeholder="Select scheme"
            options={REGISTRATION_SCHEME_OPTIONS}
            description="How the party is registered — regular, composition or a special economic zone"
          />
        </FormSection>
        <FormSection title="Status" contentClassName="grid grid-cols-1 gap-4">
          <Switch name="isPrimary" label="Primary registration" description="Used as the default for this country" />
          {binding.eInvoicing && (
            <Switch
              name="eInvoicingRequired"
              label="E-invoicing required"
              description="Invoices under this registration are registered with the tax authority before they are sent"
            />
          )}
        </FormSection>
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
