import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { useOrgCountryCode } from '@vritti/quantum-ui/hooks';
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
  partyRegistrationSchema,
  REGISTRATION_SCHEME_OPTIONS,
  registrationFormat,
} from '@/schemas/party-registrations';
import { JurisdictionSelector } from '@/selectors/jurisdiction';
import { RegistrationTypeSelector } from '@/selectors/registration-type';
import type { RegistrationsBinding } from '../../../bindings';

interface AddRegistrationDialogProps {
  partyId: string;
  binding: RegistrationsBinding;
  onSuccess: () => void;
  onCancel: () => void;
}

export const AddRegistrationDialog: React.FC<AddRegistrationDialogProps> = ({
  partyId,
  binding,
  onSuccess,
  onCancel,
}) => {
  const orgCountryCode = useOrgCountryCode();
  const form = useForm<PartyRegistrationFormData>({
    resolver: zodResolver(partyRegistrationSchema),
    defaultValues: {
      registrationNumber: '',
      countryCode: orgCountryCode,
      scheme: 'REGULAR',
      isPrimary: false,
      eInvoicingRequired: false,
    },
  });
  const countryCode = useWatch({ control: form.control, name: 'countryCode' });
  const registrationType = useWatch({ control: form.control, name: 'registrationType' });
  const format = registrationType ? registrationFormat(countryCode, registrationType) : undefined;
  const isOther = registrationType === OTHER_REGISTRATION_TYPE;

  const createMutation = binding.useCreate(partyId, { onSuccess });

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={({ eInvoicingRequired, ...data }: PartyRegistrationFormData) => ({
        ...data,
        jurisdictionId: data.registrationType === OTHER_REGISTRATION_TYPE ? (data.jurisdictionId ?? null) : null,
        ...(binding.eInvoicing ? { eInvoicingRequired } : {}),
      })}
    >
      <div className="flex flex-col gap-6">
        <FormSection title="Tax registration">
          <ISOCountrySelector
            name="countryCode"
            onOptionSelect={(option) => {
              if (option?.value === countryCode) return;
              form.resetField('registrationType');
              form.resetField('jurisdictionId');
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
        <Button type="submit" loadingText="Adding...">
          Add Registration
        </Button>
      </DialogActions>
    </Form>
  );
};
