import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import {
  type PartyBankAccountFormData,
  type PartyBankAccountRow,
  partyBankAccountSchema,
  toPartyBankAccountPayload,
} from '@/schemas/party-bank-accounts';
import type { BankAccountsBinding } from '../../../bindings';
import { useBankAccountFields } from './useBankAccountFields';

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
  const form = useForm<PartyBankAccountFormData>({
    resolver: zodResolver(partyBankAccountSchema),
    defaultValues: {
      accountName: account.accountName,
      countryCode: account.countryCode,
      currencyCode: account.currencyCode ?? undefined,
      accountNumber: account.accountNumber ?? '',
      iban: account.iban ?? '',
      bankCode: account.bankCode ?? '',
      swiftCode: account.swiftCode ?? '',
      bankName: account.bankName ?? '',
      branchName: account.branchName ?? '',
      upiId: account.upiId ?? '',
      isPrimary: account.isPrimary,
      isActive: account.isActive,
    },
  });

  const fields = useBankAccountFields(form);
  const updateMutation = binding.useUpdate(partyId, { onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ bankAccountId: account.id, data: toPartyBankAccountPayload(data) })}
    >
      <div className="flex flex-col gap-6">{fields}</div>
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
