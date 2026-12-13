import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import type { PaymentAccountField } from './payment-methods';

export interface PartyBankAccountRow {
  id: string;
  partyId: string;
  accountName: string;
  countryCode: string;
  currencyCode: CurrencyCode;
  accountNumber: string;
  iban: string | null;
  bankCode: string | null;
  swiftCode: string | null;
  bankName: string;
  branchName: string | null;
  upiId: string | null;
  isPrimary: boolean;
  isActive: boolean;
  createdAt: string;
  requiredForPayment: PaymentAccountField[];
}

export type PartyBankAccountsTableResponse = TableResponse<PartyBankAccountRow>;

export type PartyBankAccountSelectSource = 'id' | 'accountName' | 'maskedAccount';

export type PartyBankAccountSelectSort = 'primary' | 'name';

export interface PartyBankAccountSelectFields {
  isPrimary: boolean;
  countryCode: string;
  currencyCode: CurrencyCode;
  upiId: string | null;
}
