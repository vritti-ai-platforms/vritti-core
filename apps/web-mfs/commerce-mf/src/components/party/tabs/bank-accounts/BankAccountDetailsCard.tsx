import { bankRoutingDetails } from '@vritti/platform/banking';
import { Card, CardContent } from '@vritti/quantum-ui/Card';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { countryFlag } from '@vritti/quantum-ui/selects/iso-country';
import type React from 'react';
import type { PartyBankAccountRow } from '@/schemas/party-bank-accounts';

interface BankAccountDetailsCardProps {
  account: PartyBankAccountRow;
}

// A bank account's country and currency, then its routing details as its bank country names them; one not on record
// shows —
export const BankAccountDetailsCard: React.FC<BankAccountDetailsCardProps> = ({ account }) => (
  <Card className="gap-0 py-2 text-left shadow-none">
    <CardContent className="flex flex-wrap gap-x-6 gap-y-2 px-3">
      <DetailField label="Country" type="string" value={`${countryFlag(account.countryCode)} ${account.countryCode}`} />
      <DetailField label="Currency" type="string" value={account.currencyCode} mono />
      {bankRoutingDetails(account).map(({ field, label, value }) => (
        <DetailField key={field} label={label} type="string" value={value} mono />
      ))}
    </CardContent>
  </Card>
);
