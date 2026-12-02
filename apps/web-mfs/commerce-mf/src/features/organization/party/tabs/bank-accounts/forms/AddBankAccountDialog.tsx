import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { useOrgCountryCode, useWorkspaceCurrency } from '@vritti/quantum-ui/hooks';
import { Switch } from '@vritti/quantum-ui/Switch';
import { CurrencySelector } from '@vritti/quantum-ui/selects/currency';
import { ISOCountrySelector } from '@vritti/quantum-ui/selects/iso-country';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { bankCountryProfile, ibanPlaceholder } from '@/schemas/bank-account-rules';
import {
  type CreatePartyBankAccountFormData,
  createPartyBankAccountSchema,
  toCreatePartyBankAccountPayload,
} from '@/schemas/party-bank-accounts';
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
  const form = useForm<CreatePartyBankAccountFormData>({
    resolver: zodResolver(createPartyBankAccountSchema),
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

  const countryCode = useWatch({ control: form.control, name: 'countryCode' });
  const { accountNumber, bankCode, iban, upiId } = bankCountryProfile(countryCode);
  const createMutation = binding.useCreate(partyId, { onSuccess });

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={toCreatePartyBankAccountPayload}
    >
      <div className="flex flex-col gap-6">
        <FormSection title="Account">
          <TextField name="accountName" label="Account Holder" placeholder="e.g. Acme Foods Pvt Ltd" />
          <ISOCountrySelector
            name="countryCode"
            label="Bank Country"
            clearable={false}
            onOptionSelect={(option, currency) => {
              if (option.value !== countryCode) {
                form.setValue('currencyCode', currency, { shouldValidate: true });
              }
            }}
          />
          <TextField name="accountNumber" label={accountNumber.label} placeholder={accountNumber.placeholder} />
          {bankCode && <TextField name="bankCode" label={bankCode.label} placeholder={bankCode.placeholder} />}
          {iban && <TextField name="iban" label={iban.label} placeholder={ibanPlaceholder(countryCode)} />}
          {upiId && <TextField name="upiId" label={upiId.label} placeholder={upiId.placeholder} />}
          <CurrencySelector name="currencyCode" label="Account Currency" />
        </FormSection>
        <FormSection title="Bank">
          <TextField name="bankName" label="Bank Name" placeholder="e.g. HDFC Bank" />
          <TextField name="branchName" label="Branch" placeholder="e.g. Banjara Hills" />
          <TextField name="swiftCode" label="SWIFT / BIC" placeholder="e.g. HDFCINBBXXX" />
        </FormSection>
        <FormSection title="Status" contentClassName="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Switch name="isPrimary" label="Primary account" description="Default payee for this party" />
          <Switch name="isActive" label="Active" description="Inactive accounts are hidden from payment picks" />
        </FormSection>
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
