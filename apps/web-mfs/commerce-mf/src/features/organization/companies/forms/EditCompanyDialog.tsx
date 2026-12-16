import { AddressField } from '@vritti/quantum-ui/AddressField';
import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { PhoneField } from '@vritti/quantum-ui/PhoneField';
import { ISOCountrySelector } from '@vritti/quantum-ui/selects/iso-country';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useUpdateCompany } from '@/hooks/organization/companies';
import {
  type CompanyData,
  type UpdateCompanyFormData,
  type UpdateCompanyFormValues,
  updateCompanySchema,
} from '@/schemas/companies';

interface EditCompanyDialogProps {
  company: CompanyData;
  onSuccess: () => void;
  onCancel: () => void;
}

export const EditCompanyDialog: React.FC<EditCompanyDialogProps> = ({ company, onSuccess, onCancel }) => {
  const form = useForm<UpdateCompanyFormValues, unknown, UpdateCompanyFormData>({
    resolver: zodResolver(updateCompanySchema),
    defaultValues: {
      displayName: company.displayName,
      legalName: company.legalName ?? '',
      email: company.email ?? '',
      phone: company.phone ?? '',
      website: company.website ?? '',
      countryCode: company.countryCode,
      address: company.primaryAddress ? company.primaryAddress.address : { countryCode: company.countryCode },
    },
  });

  const updateMutation = useUpdateCompany({ onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        id: company.id,
        data: {
          displayName: data.displayName,
          legalName: company.isLegalEntity ? undefined : data.legalName,
          email: data.email,
          phone: data.phone,
          website: data.website,
          countryCode: company.isLegalEntity ? undefined : data.countryCode,
          address: data.address,
        },
      })}
    >
      <div className="flex flex-col gap-6">
        <FormSection title="Company">
          <TextField name="displayName" label="Name" placeholder="e.g. Acme Traders" />
          <TextField
            name="legalName"
            label="Legal Name"
            placeholder="e.g. Acme Traders Pvt Ltd"
            disabled={company.isLegalEntity}
            description={company.isLegalEntity ? 'The legal name comes from your legal entity.' : undefined}
          />
          <ISOCountrySelector
            name="countryCode"
            label="Country"
            description={
              company.isLegalEntity ? 'The country comes from your legal entity.' : 'Where the company is based'
            }
            disabled={company.isLegalEntity}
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
        <Button type="submit" loadingText="Saving...">
          Save Changes
        </Button>
      </DialogActions>
    </Form>
  );
};
