import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { type AddCompanyContactFormData, addCompanyContactSchema, CONTACT_FUNCTION_OPTIONS } from '@/schemas/companies';
import { PersonPickerModeValues } from '@/schemas/people';
import { PersonSelector } from '@/selectors/person';
import type { ContactsBinding } from '../../../bindings';
import { FunctionsEditor } from '../../../forms/FunctionsEditor';

interface AddContactDialogProps {
  partyId: string;
  binding: ContactsBinding;
  onSuccess: () => void;
  onCancel: () => void;
}

export const AddContactDialog: React.FC<AddContactDialogProps> = ({ partyId, binding, onSuccess, onCancel }) => {
  const form = useForm<AddCompanyContactFormData>({
    resolver: zodResolver(addCompanyContactSchema),
    defaultValues: {
      jobTitle: '',
      functions: [],
    },
  });

  const addMutation = binding.useCreate(partyId, { onSuccess });

  return (
    <Form
      form={form}
      mutation={addMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        childPartyId: data.personId,
        jobTitle: data.jobTitle,
        functions: data.functions,
      })}
    >
      <div className="flex flex-col gap-6">
        <FormSection title="Person" contentClassName="grid grid-cols-1 gap-4">
          <PersonSelector name="personId" mode={PersonPickerModeValues.NOT_CONTACT_OF} companyId={partyId} />
        </FormSection>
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
        <Button type="submit" loadingText="Adding...">
          Add Contact
        </Button>
      </DialogActions>
    </Form>
  );
};
