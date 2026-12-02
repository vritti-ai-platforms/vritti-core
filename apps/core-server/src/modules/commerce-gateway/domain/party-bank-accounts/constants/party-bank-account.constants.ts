export const PARTY_BANK_ACCOUNT_PAYMENT_FIELDS = ['upiId'] as const;

export type PartyBankAccountPaymentField = (typeof PARTY_BANK_ACCOUNT_PAYMENT_FIELDS)[number];
