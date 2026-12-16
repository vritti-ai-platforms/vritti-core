import { AddressField } from '@vritti/quantum-ui/AddressField';
import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { useOrgCountryCode } from '@vritti/quantum-ui/hooks';
import { PhoneField } from '@vritti/quantum-ui/PhoneField';
import { ISOCountrySelector } from '@vritti/quantum-ui/selects/iso-country';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useCreateCompany } from '@/hooks/organization/companies';
import { type CreateCompanyFormData, type CreateCompanyFormValues, createCompanySchema } from '@/schemas/companies';

interface AddCompanyDialogProps {
  onSuccess: () => void;
  onCancel: () => void;
}

export const AddCompanyDialog: React.FC<AddCompanyDialogProps> = ({ onSuccess, onCancel }) => {
  const orgCountryCode = useOrgCountryCode();
  const form = useForm<CreateCompanyFormValues, unknown, CreateCompanyFormData>({
    resolver: zodResolver(createCompanySchema),
    defaultValues: {
      displayName: '',
      legalName: '',
      email: '',
      phone: '',
      website: '',
      countryCode: orgCountryCode,
      address: { countryCode: orgCountryCode },
    },
  });

  const createMutation = useCreateCompany({ onSuccess });

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        displayName: data.displayName,
        legalName: data.legalName,
        email: data.email,
        phone: data.phone,
        website: data.website,
        countryCode: data.countryCode,
        address: data.address,
      })}
    >
      <div className="flex flex-col gap-6">
        <FormSection title="Company">
          <TextField name="displayName" label="Name" placeholder="e.g. Acme Traders" />
          <TextField name="legalName" label="Legal Name" placeholder="e.g. Acme Traders Pvt Ltd" />
          <ISOCountrySelector
            name="countryCode"
            label="Country"
            description="Where the company is based"
            clearable={false}
          />
        </FormSection>
        <FormSection title="Contact">
          <TextField name="email" label="Email" type="email" placeholder="e.g. contact@acme.com" />
          <PhoneField name="phone" label="Phone" placeholder="e.g. +91 98765 43210" />
          <TextField name="website" label="Website" placeholder="e.g. https://acme.com" />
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
          Add Company
        </Button>
      </DialogActions>
    </Form>
  );
};
