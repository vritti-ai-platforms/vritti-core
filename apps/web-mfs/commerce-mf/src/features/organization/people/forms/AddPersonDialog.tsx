import { AddressField } from '@vritti/quantum-ui/AddressField';
import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { useOrgCountryCode } from '@vritti/quantum-ui/hooks';
import { NumberHolderValues } from '@vritti/quantum-ui/identifiers';
import { PhoneField } from '@vritti/quantum-ui/PhoneField';
import { ISOCountrySelector } from '@vritti/quantum-ui/selects/iso-country';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useCreatePerson } from '@/hooks/organization/people';
import { identifierTypeFormat } from '@/schemas/party-identifiers';
import { type CreatePersonFormData, type CreatePersonFormValues, createPersonSchema } from '@/schemas/people';
import { IdentifierTypeSelector } from '@/selectors/identifier-type';

interface AddPersonDialogProps {
  onSuccess: () => void;
  onCancel: () => void;
}

export const AddPersonDialog: React.FC<AddPersonDialogProps> = ({ onSuccess, onCancel }) => {
  const orgCountryCode = useOrgCountryCode();
  const form = useForm<CreatePersonFormValues, unknown, CreatePersonFormData>({
    resolver: zodResolver(createPersonSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      identifierValue: '',
      countryCode: orgCountryCode,
      address: { countryCode: orgCountryCode },
    },
  });

  const createMutation = useCreatePerson({ onSuccess });
  const [countryCode, identifierType] = useWatch({ control: form.control, name: ['countryCode', 'identifierType'] });
  const identifierFormat = identifierType
    ? identifierTypeFormat(countryCode, NumberHolderValues.PERSON, identifierType)
    : undefined;

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        phone: data.phone,
        countryCode: data.countryCode,
        identifierType: data.identifierValue ? data.identifierType || undefined : undefined,
        identifierValue: data.identifierValue || undefined,
        address: data.address,
      })}
    >
      <div className="flex flex-col gap-6">
        <FormSection title="Person">
          <TextField name="firstName" label="First Name" placeholder="e.g. John" />
          <TextField name="lastName" label="Last Name" placeholder="e.g. Doe" />
          <ISOCountrySelector
            name="countryCode"
            label="Country"
            description="Where the person is based"
            clearable={false}
            onOptionSelect={(option) => {
              if (option.value !== countryCode) form.resetField('identifierType');
            }}
          />
        </FormSection>
        <FormSection title="Contact">
          <PhoneField name="phone" label="Phone" placeholder="e.g. +91 98765 43210" />
          <TextField name="email" label="Email" type="email" placeholder="e.g. john@acme.com" />
        </FormSection>
        <FormSection title="Identity Document" description="Optional — add more on the Identifiers tab.">
          <IdentifierTypeSelector
            name="identifierType"
            countryCode={countryCode}
            holder={NumberHolderValues.PERSON}
            clearable
          />
          <TextField
            name="identifierValue"
            label="Number"
            placeholder={identifierFormat ? `e.g. ${identifierFormat.example}` : 'As printed on the document'}
          />
        </FormSection>
        <FormSection
          title="Primary Address"
          description="Optional — add more on the Addresses tab."
          contentClassName="block"
        >
          <AddressField name="address" />
        </FormSection>
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Creating...">
          Add Person
        </Button>
      </DialogActions>
    </Form>
  );
};
