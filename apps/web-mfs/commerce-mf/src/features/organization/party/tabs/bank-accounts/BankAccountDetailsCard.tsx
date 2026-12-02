import { Card, CardContent } from '@vritti/quantum-ui/Card';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { countryFlag } from '@vritti/quantum-ui/selects/iso-country';
import type React from 'react';
import { bankCountryProfile } from '@/schemas/bank-account-rules';
import type { PartyBankAccountRow } from '@/schemas/party-bank-accounts';

interface BankAccountDetailsCardProps {
  account: PartyBankAccountRow;
}

// A bank account's country and currency, then its routing details as its bank country names them (IFSC and UPI in India, the routing number in the US,
// the sort code and IBAN in the UK, the IBAN in IBAN countries, the SWIFT / BIC) and its branch; one not on record shows —
export const BankAccountDetailsCard: React.FC<BankAccountDetailsCardProps> = ({ account }) => {
  const { bankCode, iban, upiId, branchName, swiftCode } = bankCountryProfile(account.countryCode);
  const details = [
    { label: bankCode?.label, value: account.bankCode },
    { label: iban?.label, value: account.iban },
    { label: upiId?.label, value: account.upiId },
    { label: swiftCode.label, value: account.swiftCode },
  ].flatMap(({ label, value }) => (label ? [{ label, value }] : []));

  return (
    <Card className="gap-0 py-2 text-left shadow-none">
      <CardContent className="flex flex-wrap gap-x-6 gap-y-2 px-3">
        <DetailField
          label="Country"
          type="string"
          value={`${countryFlag(account.countryCode)} ${account.countryCode}`}
        />
        <DetailField label="Currency" type="string" value={account.currencyCode} mono />
        {details.map(({ label, value }) => (
          <DetailField key={label} label={label} type="string" value={value} mono />
        ))}
        <DetailField label={branchName.label} type="string" value={account.branchName} />
      </CardContent>
    </Card>
  );
};
