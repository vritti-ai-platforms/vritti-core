import { FormSection } from '@vritti/quantum-ui/Form';
import { Switch } from '@vritti/quantum-ui/Switch';
import { CurrencySelector } from '@vritti/quantum-ui/selects/currency';
import { ISOCountrySelector } from '@vritti/quantum-ui/selects/iso-country';
import { TextField } from '@vritti/quantum-ui/TextField';
import { type UseFormReturn, useWatch } from 'react-hook-form';
import { bankCodeLabel, type PartyBankAccountFormData } from '@/schemas/party-bank-accounts';

// A bank account's sections, shared by adding and editing one; the bank code takes the bank country's name for it.
// Returned as elements so the fields sit directly in the form
export function useBankAccountFields(form: UseFormReturn<PartyBankAccountFormData>) {
  const countryCode = useWatch({ control: form.control, name: 'countryCode' });

  return (
    <>
      <FormSection title="Account">
        <TextField name="accountName" label="Account Holder" placeholder="e.g. Acme Foods Pvt Ltd" />
        <ISOCountrySelector name="countryCode" label="Bank Country" />
        <TextField name="accountNumber" label="Account Number" placeholder="e.g. 50100123456789" />
        <TextField name="iban" label="IBAN" placeholder="e.g. GB82 WEST 1234 5698 7654 32" />
        <CurrencySelector name="currencyCode" label="Account Currency" clearable />
        <TextField name="upiId" label="UPI ID" placeholder="e.g. acme@hdfcbank" />
      </FormSection>
      <FormSection title="Bank">
        <TextField name="bankName" label="Bank Name" placeholder="e.g. HDFC Bank" />
        <TextField name="branchName" label="Branch" placeholder="e.g. Banjara Hills" />
        <TextField name="bankCode" label={bankCodeLabel(countryCode)} />
        <TextField name="swiftCode" label="SWIFT / BIC" placeholder="e.g. HDFCINBBXXX" />
      </FormSection>
      <FormSection title="Status" contentClassName="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Switch name="isPrimary" label="Primary account" description="Default payee for this party" />
        <Switch name="isActive" label="Active" description="Inactive accounts are hidden from payment picks" />
      </FormSection>
    </>
  );
}
