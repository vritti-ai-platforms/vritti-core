import { Select } from '@vritti/quantum-ui/Select';
import { useState } from 'react';
import { type PaymentAccount, paymentMethodsFor } from '@/schemas/payment-methods';
import { PartyBankAccountSelector } from '@/selectors/party-bank-account';

// Returns the preferred bank account and method fields; picking an account elsewhere clears the method
export function usePreferredPaymentFields(partyId: string | undefined, clearMethod: () => void) {
  const [account, setAccount] = useState<PaymentAccount | null>(null);
  const methods = account ? paymentMethodsFor(account) : [];

  const pickAccount = (next: PaymentAccount | null) => {
    const movedAway =
      account !== null &&
      (next === null ||
        next.countryCode !== account.countryCode ||
        next.currencyCode !== account.currencyCode ||
        next.upiId !== account.upiId);
    if (movedAway) clearMethod();
    setAccount(next);
  };

  return (
    <>
      <PartyBankAccountSelector
        name="preferredBankAccountId"
        label="Preferred Bank Account"
        partyId={partyId}
        clearable
        description="The supplier's bank account this legal entity pays into"
        onOptionSelect={(option) =>
          pickAccount(
            option
              ? {
                  countryCode: option.additionals.countryCode,
                  currencyCode: option.additionals.currencyCode,
                  upiId: option.additionals.upiId,
                }
              : null,
          )
        }
      />
      <Select
        name="preferredPaymentMethod"
        label="Preferred Payment Method"
        clearable
        placeholder={account ? 'Select a method' : 'Select the bank account first'}
        options={methods.map((method) => ({ value: method.code, label: method.label }))}
        disabled={!account}
      />
    </>
  );
}
