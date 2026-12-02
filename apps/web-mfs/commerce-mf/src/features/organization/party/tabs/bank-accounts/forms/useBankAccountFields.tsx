import { FormSection } from '@vritti/quantum-ui/Form';
import { Switch } from '@vritti/quantum-ui/Switch';
import { CurrencySelector } from '@vritti/quantum-ui/selects/currency';
import { ISOCountrySelector } from '@vritti/quantum-ui/selects/iso-country';
import { TextField } from '@vritti/quantum-ui/TextField';
import { type UseFormReturn, useWatch } from 'react-hook-form';
import { bankCountryProfile, ibanPlaceholder } from '@/schemas/bank-account-rules';
import type { PartyBankAccountFormData } from '@/schemas/party-bank-accounts';

// A bank account's sections, shared by adding and editing one. The bank country picks the account fields shown and what
// they are called (IFSC in India, sort code in the UK, the IBAN beside the account number in IBAN countries), and
// picking another country sets the account currency to that country's; the country the form opens with keeps the
// form's currency. Fields it hides are not saved. Returned as elements so the fields sit directly in the form
export function useBankAccountFields(form: UseFormReturn<PartyBankAccountFormData>) {
  const countryCode = useWatch({ control: form.control, name: 'countryCode' });
  const { accountNumber, bankCode, iban, upiId } = bankCountryProfile(countryCode);

  return (
    <>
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
    </>
  );
}
