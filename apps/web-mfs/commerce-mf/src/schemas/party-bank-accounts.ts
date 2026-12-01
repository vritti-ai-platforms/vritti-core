import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCurrencyCode } from '@vritti/quantum-ui/zod';

const IBAN_PATTERN = /^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/;
const SWIFT_PATTERN = /^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/;
const IFSC_PATTERN = /^[A-Z]{4}0[A-Z0-9]{6}$/;

// What each country calls the bank's national routing key
const BANK_CODE_LABELS: Record<string, string> = {
  IN: 'IFSC Code',
  GB: 'Sort Code',
  US: 'Routing Number (ABA)',
  AU: 'BSB',
  CA: 'Transit Number',
};

export function bankCodeLabel(countryCode: string | undefined): string {
  return (countryCode && BANK_CODE_LABELS[countryCode]) || 'Bank Code';
}

export function compactIban(iban: string): string {
  return iban.replace(/\s+/g, '').toUpperCase();
}

export const partyBankAccountSchema = z
  .object({
    accountName: z.string({ error: 'Account holder is required' }).min(1, 'Account holder is required').max(255),
    countryCode: z.string({ error: 'Select the bank country' }).length(2, 'Select the bank country'),
    currencyCode: zodCurrencyCode().optional(),
    accountNumber: z.string().max(50),
    iban: z.string().max(42),
    bankCode: z.string().max(20),
    swiftCode: z.string().max(11),
    bankName: z.string().max(255),
    branchName: z.string().max(255),
    upiId: z.string().max(100),
    isPrimary: z.boolean(),
    isActive: z.boolean(),
  })
  .superRefine((data, ctx) => {
    const iban = compactIban(data.iban);
    if (!data.accountNumber.trim() && !iban) {
      ctx.addIssue({ code: 'custom', path: ['accountNumber'], message: 'Enter an account number or an IBAN' });
    }
    if (iban && !IBAN_PATTERN.test(iban)) {
      ctx.addIssue({ code: 'custom', path: ['iban'], message: 'Enter a valid IBAN' });
    } else if (iban && data.countryCode && !iban.startsWith(data.countryCode)) {
      ctx.addIssue({ code: 'custom', path: ['iban'], message: `Use an IBAN from ${data.countryCode}` });
    }
    if (data.swiftCode && !SWIFT_PATTERN.test(data.swiftCode.trim().toUpperCase())) {
      ctx.addIssue({ code: 'custom', path: ['swiftCode'], message: 'Enter an 8 or 11 character SWIFT / BIC code' });
    }
    if (data.countryCode === 'IN' && data.bankCode && !IFSC_PATTERN.test(data.bankCode.trim().toUpperCase())) {
      ctx.addIssue({ code: 'custom', path: ['bankCode'], message: 'Enter an 11 character IFSC code' });
    }
  });

export type PartyBankAccountFormData = z.infer<typeof partyBankAccountSchema>;

export interface PartyBankAccountPayload {
  accountName: string;
  countryCode: string;
  currencyCode: CurrencyCode | null;
  accountNumber: string | null;
  iban: string | null;
  bankCode: string | null;
  swiftCode: string | null;
  bankName: string | null;
  branchName: string | null;
  upiId: string | null;
  isPrimary: boolean;
  isActive: boolean;
}

// The form's values as the API takes them — empty text as null, IBAN without spaces, codes upper-case
export function toPartyBankAccountPayload(data: PartyBankAccountFormData): PartyBankAccountPayload {
  return {
    accountName: data.accountName,
    countryCode: data.countryCode,
    currencyCode: data.currencyCode ?? null,
    accountNumber: data.accountNumber.trim() || null,
    iban: compactIban(data.iban) || null,
    bankCode: data.bankCode.trim().toUpperCase() || null,
    swiftCode: data.swiftCode.trim().toUpperCase() || null,
    bankName: data.bankName.trim() || null,
    branchName: data.branchName.trim() || null,
    upiId: data.upiId.trim() || null,
    isPrimary: data.isPrimary,
    isActive: data.isActive,
  };
}

export interface PartyBankAccountRow {
  id: string;
  partyId: string;
  accountName: string;
  countryCode: string;
  currencyCode: CurrencyCode | null;
  accountNumber: string | null;
  iban: string | null;
  bankCode: string | null;
  swiftCode: string | null;
  bankName: string | null;
  branchName: string | null;
  upiId: string | null;
  isPrimary: boolean;
  isActive: boolean;
  createdAt: string;
}

export type PartyBankAccountsTableResponse = TableResponse<PartyBankAccountRow>;

export type PartyBankAccountSelectSource = 'id' | 'accountName' | 'maskedAccount';

export type PartyBankAccountSelectSort = 'primary' | 'name';

export interface PartyBankAccountSelectFields {
  isPrimary: boolean;
}
