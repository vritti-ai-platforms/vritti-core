import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { Switch } from '@vritti/quantum-ui/Switch';
import { CurrencySelector } from '@vritti/quantum-ui/selects/currency';
import { ISOCountrySelector } from '@vritti/quantum-ui/selects/iso-country';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { bankCountryProfile, ibanPlaceholder } from '@/schemas/bank-account-rules';
import {
  buildPartyBankAccountSchema,
  type PartyBankAccountFormData,
  type PartyBankAccountRow,
  toPartyBankAccountPayload,
} from '@/schemas/party-bank-accounts';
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
  const form = useForm<PartyBankAccountFormData>({
    resolver: zodResolver(buildPartyBankAccountSchema(account.requiredForPayment)),
    defaultValues: {
      accountName: account.accountName,
      countryCode: account.countryCode,
      currencyCode: account.currencyCode,
      accountNumber: account.accountNumber,
      iban: account.iban ?? '',
      bankCode: account.bankCode ?? '',
      swiftCode: account.swiftCode ?? '',
      bankName: account.bankName,
      branchName: account.branchName ?? '',
      upiId: account.upiId ?? '',
      isPrimary: account.isPrimary,
    },
  });

  const countryCode = useWatch({ control: form.control, name: 'countryCode' });
  const { accountNumber, bankCode, iban, upiId } = bankCountryProfile(countryCode);
  const updateMutation = binding.useUpdate(partyId, { onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ bankAccountId: account.id, data: toPartyBankAccountPayload(data) })}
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
          {upiId && (
            <TextField
              name="upiId"
              label={upiId.label}
              placeholder={upiId.placeholder}
              description={
                account.requiredForPayment.includes('upiId')
                  ? 'A legal entity pays to this UPI ID, so it cannot be cleared'
                  : undefined
              }
            />
          )}
          <CurrencySelector name="currencyCode" label="Account Currency" />
        </FormSection>
        <FormSection title="Bank">
          <TextField name="bankName" label="Bank Name" placeholder="e.g. HDFC Bank" />
          <TextField name="branchName" label="Branch" placeholder="e.g. Banjara Hills" />
          <TextField name="swiftCode" label="SWIFT / BIC" placeholder="e.g. HDFCINBBXXX" />
        </FormSection>
        <FormSection title="Status">
          <Switch name="isPrimary" label="Primary account" description="Default payee for this party" />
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
