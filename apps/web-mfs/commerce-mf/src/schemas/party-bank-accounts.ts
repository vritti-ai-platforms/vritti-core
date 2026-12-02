import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCurrencyCode } from '@vritti/quantum-ui/zod';
import {
  BANK_DETAIL_FIELDS,
  type BankAccountDetails,
  type BankDetailField,
  bankAccountGaps,
  bankCountryProfile,
} from './bank-account-rules';
import type { PaymentAccountField } from './payment-methods';

// The text fields the account checks read; they run whenever these parsed, so an unpicked country doesn't hide them
const CROSS_CHECKED_FIELDS: string[] = [...BANK_DETAIL_FIELDS];

export function compactIban(iban: string): string {
  return iban.replace(/\s+/g, '').toUpperCase();
}

// The account fields as they are checked and saved: only those the bank country uses, account number and IBAN without
// spaces, upper-case like the bank code and SWIFT, empty as null
function bankAccountDetails(data: {
  countryCode: string;
  accountNumber: string;
  iban: string;
  bankCode: string;
  upiId: string;
  bankName: string;
  branchName: string;
  swiftCode: string;
}): BankAccountDetails {
  const profile = bankCountryProfile(data.countryCode);
  const used = (field: BankDetailField, value: string) => (profile[field] ? value || null : null);
  return {
    countryCode: data.countryCode,
    accountNumber: data.accountNumber.replace(/\s+/g, '').toUpperCase(),
    iban: used('iban', compactIban(data.iban)),
    bankCode: used('bankCode', data.bankCode.trim().toUpperCase()),
    upiId: used('upiId', data.upiId.trim()),
    bankName: data.bankName.trim(),
    branchName: data.branchName.trim() || null,
    swiftCode: data.swiftCode.trim().toUpperCase() || null,
  };
}

const bankAccountObject = z.object({
  accountName: z.string({ error: 'Account holder is required' }).min(1, 'Account holder is required').max(255),
  countryCode: z.string({ error: 'Select the bank country' }).length(2, 'Select the bank country'),
  currencyCode: zodCurrencyCode('Select the account currency'),
  accountNumber: z.string().max(50),
  iban: z.string().max(42),
  bankCode: z.string().max(20),
  swiftCode: z.string().max(11),
  bankName: z.string().max(255),
  branchName: z.string().max(255),
  upiId: z.string().max(100),
  isPrimary: z.boolean(),
});

// Flags each account field the bank country's rules reject
function addBankDetailGaps(data: z.infer<typeof bankAccountObject>, ctx: z.RefinementCtx) {
  for (const gap of bankAccountGaps(bankAccountDetails(data))) {
    ctx.addIssue({ code: 'custom', path: [gap.field], message: gap.message });
  }
}

const BANK_DETAIL_CHECK = {
  when: ({ issues }: { issues: { path?: PropertyKey[] }[] }) =>
    !issues.some((issue) => CROSS_CHECKED_FIELDS.includes(String(issue.path?.[0]))),
};

// Editing an account: its details; its status changes on its own endpoint
export const partyBankAccountSchema = bankAccountObject.superRefine(addBankDetailGaps, BANK_DETAIL_CHECK);

// Editing an account a legal entity pays by a method that needs some of its fields (UPI needs the UPI ID): those fields
// cannot be cleared, nor dropped by moving the account to a bank country that has no such field
export function buildPartyBankAccountSchema(requiredForPayment: readonly PaymentAccountField[]) {
  return partyBankAccountSchema.superRefine((data, ctx) => {
    const details = bankAccountDetails(data);
    for (const field of requiredForPayment) {
      if (details[field]) continue;
      const kept = Boolean(bankCountryProfile(data.countryCode)[field]);
      ctx.addIssue({
        code: 'custom',
        path: [kept ? field : 'countryCode'],
        message: kept ? 'A legal entity pays to this UPI ID' : 'A legal entity pays this account by UPI here',
      });
    }
  });
}

export const createPartyBankAccountSchema = bankAccountObject
  .extend({ isActive: z.boolean() })
  .superRefine(addBankDetailGaps, BANK_DETAIL_CHECK);

export type PartyBankAccountFormData = z.infer<typeof partyBankAccountSchema>;

export type CreatePartyBankAccountFormData = z.infer<typeof createPartyBankAccountSchema>;

export interface PartyBankAccountPayload {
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
}

export interface CreatePartyBankAccountPayload extends PartyBankAccountPayload {
  isActive: boolean;
}

// The form's values as the API takes them: only the account fields the bank country uses, empty text as null, account
// number and IBAN without spaces, codes upper-case
export function toPartyBankAccountPayload(data: PartyBankAccountFormData): PartyBankAccountPayload {
  return {
    ...bankAccountDetails(data),
    accountName: data.accountName,
    currencyCode: data.currencyCode,
    isPrimary: data.isPrimary,
  };
}

// A new account's values as the API takes them, with whether it starts active
export function toCreatePartyBankAccountPayload(data: CreatePartyBankAccountFormData): CreatePartyBankAccountPayload {
  return { ...toPartyBankAccountPayload(data), isActive: data.isActive };
}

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
