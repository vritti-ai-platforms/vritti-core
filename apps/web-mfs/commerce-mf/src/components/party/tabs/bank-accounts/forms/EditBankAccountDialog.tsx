import {
  type BankAccountFormData,
  bankAccountFields,
  bankAccountFormValues,
  buildBankAccountSchema,
  toBankAccountPayload,
} from '@vritti/platform-ui';
import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import type { PartyBankAccountRow } from '@/schemas/party-bank-accounts';
import type { BankAccountsBinding } from '../../../bindings';

interface EditBankAccountDialogProps {
  partyId: string;
  binding: BankAccountsBinding;
  account: PartyBankAccountRow;
  onSuccess: () => void;
  onCancel: () => void;
}

export const EditBankAccountDialog: React.FC<EditBankAccountDialogProps> = ({
  partyId,
  binding,
  account,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<BankAccountFormData>({
    resolver: zodResolver(buildBankAccountSchema(account.requiredForPayment)),
    defaultValues: bankAccountFormValues(account),
  });

  const countryCode = useWatch({ control: form.control, name: 'countryCode' });
  const updateMutation = binding.useUpdate(partyId, { onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ bankAccountId: account.id, data: toBankAccountPayload(data) })}
    >
      <div className="flex flex-col gap-6">
        {bankAccountFields({
          mode: 'edit',
          countryCode,
          requiredForPayment: account.requiredForPayment,
          onCountryChange: (currencyCode) => form.setValue('currencyCode', currencyCode, { shouldValidate: true }),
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
