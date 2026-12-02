import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { FunctionsEditor } from '@/components/party/forms/FunctionsEditor';
import { useUpdateCompanyContact } from '@/hooks/organization/companies';
import {
  CONTACT_FUNCTION_OPTIONS,
  type CompanyContactRow,
  type UpdateCompanyContactFormData,
  updateCompanyContactSchema,
} from '@/schemas/companies';

interface EditCompanyContactDialogProps {
  companyId: string;
  contact: CompanyContactRow;
  onSuccess: () => void;
  onCancel: () => void;
}

export const EditCompanyContactDialog: React.FC<EditCompanyContactDialogProps> = ({
  companyId,
  contact,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<UpdateCompanyContactFormData>({
    resolver: zodResolver(updateCompanyContactSchema),
    defaultValues: {
      jobTitle: contact.jobTitle ?? '',
      functions: contact.functions.map((item) => ({ function: item.function, isPrimary: item.isPrimary })),
    },
  });

  const updateMutation = useUpdateCompanyContact(companyId, { onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        companyContactId: contact.id,
        data: {
          jobTitle: data.jobTitle || null,
          functions: data.functions,
        },
      })}
    >
      <div className="flex flex-col gap-6">
        <FormSection title="Role" contentClassName="grid grid-cols-1 gap-4">
          <TextField name="jobTitle" label="Job Title" placeholder="e.g. Procurement Manager" />
        </FormSection>
        <FormSection title="Handles" contentClassName="block">
          <FunctionsEditor name="functions" label="Contact Functions" options={CONTACT_FUNCTION_OPTIONS} />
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
