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
import { type CompanyData, type UpdateCompanyFormData, updateCompanySchema } from '@/schemas/companies';

interface EditCompanyDialogProps {
  company: CompanyData;
  onSuccess: () => void;
  onCancel: () => void;
}

export const EditCompanyDialog: React.FC<EditCompanyDialogProps> = ({ company, onSuccess, onCancel }) => {
  const form = useForm<UpdateCompanyFormData>({
    resolver: zodResolver(updateCompanySchema),
    defaultValues: {
      displayName: company.displayName,
      legalName: company.legalName ?? '',
      email: company.email ?? '',
      phone: company.phone ?? '',
      website: company.website ?? '',
      countryCode: company.countryCode,
      line1: company.primaryAddress?.line1 ?? '',
      line2: company.primaryAddress?.line2 ?? '',
      city: company.primaryAddress?.city ?? '',
      region: company.primaryAddress?.region ?? '',
      postalCode: company.primaryAddress?.postalCode ?? '',
      addressCountryCode: company.primaryAddress?.countryCode ?? company.countryCode,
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
          displayName: company.isLegalEntity ? undefined : data.displayName,
          legalName: data.legalName,
          email: data.email,
          phone: data.phone,
          website: data.website,
          countryCode: company.isLegalEntity ? undefined : data.countryCode,
          address:
            data.line1 && data.addressCountryCode
              ? {
                  line1: data.line1,
                  line2: data.line2,
                  city: data.city,
                  region: data.region,
                  postalCode: data.postalCode,
                  countryCode: data.addressCountryCode,
                }
              : undefined,
        },
      })}
    >
      <div className="flex flex-col gap-6">
        <FormSection title="Company">
          <TextField
            name="displayName"
            label="Name"
            placeholder="e.g. Acme Traders"
            disabled={company.isLegalEntity}
            description={company.isLegalEntity ? 'The trade name comes from your legal entity.' : undefined}
          />
          <TextField name="legalName" label="Legal Name" placeholder="e.g. Acme Traders Pvt Ltd" />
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
        <FormSection title="Primary Address" description="Optional — add more on the Addresses tab.">
          <TextField name="line1" label="Address Line 1" placeholder="e.g. 12 MG Road" />
          <TextField name="line2" label="Address Line 2" placeholder="e.g. Suite 4, 2nd Floor" />
          <TextField name="city" label="City" placeholder="e.g. Bengaluru" />
          <TextField name="region" label="State / Region" placeholder="e.g. Karnataka" />
          <TextField name="postalCode" label="Postal Code" placeholder="e.g. 560001" />
          <ISOCountrySelector name="addressCountryCode" label="Country" clearable={false} />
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
