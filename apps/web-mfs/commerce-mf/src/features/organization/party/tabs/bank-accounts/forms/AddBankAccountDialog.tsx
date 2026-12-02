import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { useOrgCountryCode, useWorkspaceCurrency } from '@vritti/quantum-ui/hooks';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import {
  type PartyBankAccountFormData,
  partyBankAccountSchema,
  toPartyBankAccountPayload,
} from '@/schemas/party-bank-accounts';
import type { BankAccountsBinding } from '../../../bindings';
import { useBankAccountFields } from './useBankAccountFields';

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
  const form = useForm<PartyBankAccountFormData>({
    resolver: zodResolver(partyBankAccountSchema),
    defaultValues: {
      accountName: '',
      countryCode: orgCountryCode,
      currencyCode: orgCurrency,
      accountNumber: '',
      iban: '',
      bankCode: '',
      swiftCode: '',
      bankName: '',
      branchName: '',
      upiId: '',
      isPrimary: false,
      isActive: true,
    },
  });

  const fields = useBankAccountFields(form);
  const createMutation = binding.useCreate(partyId, { onSuccess });

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={toPartyBankAccountPayload}
    >
      <div className="flex flex-col gap-6">{fields}</div>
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
