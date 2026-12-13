import {
  bankAccountFields,
  type CreateBankAccountFormData,
  createBankAccountSchema,
  newBankAccountFormValues,
  toCreateBankAccountPayload,
} from '@vritti/platform-ui';
import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { useOrgCountryCode, useWorkspaceCurrency } from '@vritti/quantum-ui/hooks';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import type { BankAccountsBinding } from '../../../bindings';

interface AddBankAccountDialogProps {
  partyId: string;
  binding: BankAccountsBinding;
  onSuccess: () => void;
  onCancel: () => void;
}

export const AddBankAccountDialog: React.FC<AddBankAccountDialogProps> = ({
  partyId,
  binding,
  onSuccess,
  onCancel,
}) => {
  const orgCountryCode = useOrgCountryCode();
  const orgCurrency = useWorkspaceCurrency();
  const form = useForm<CreateBankAccountFormData>({
    resolver: zodResolver(createBankAccountSchema),
    defaultValues: newBankAccountFormValues(orgCountryCode, orgCurrency),
  });

  const countryCode = useWatch({ control: form.control, name: 'countryCode' });
  const createMutation = binding.useCreate(partyId, { onSuccess });

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={toCreateBankAccountPayload}
    >
      <div className="flex flex-col gap-6">
        {bankAccountFields({
          mode: 'create',
          countryCode,
          onCountryChange: (currencyCode) => form.setValue('currencyCode', currencyCode, { shouldValidate: true }),
        })}
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add Account
        </Button>
      </DialogActions>
    </Form>
  );
};
