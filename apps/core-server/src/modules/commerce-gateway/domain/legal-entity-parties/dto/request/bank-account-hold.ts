export const BankAccountHolderTypeValues = {
  PAYOUT_ACCOUNT: 'PAYOUT_ACCOUNT',
  PAYOUT_CHANNEL: 'PAYOUT_CHANNEL',
} as const;
export type BankAccountHolderType = (typeof BankAccountHolderTypeValues)[keyof typeof BankAccountHolderTypeValues];

interface BankAccountHoldTarget {
  holderId: string;
  bankAccountId: string;
  legalEntityId: string;
}

export type BankAccountHold =
  | (BankAccountHoldTarget & { holderType: typeof BankAccountHolderTypeValues.PAYOUT_ACCOUNT; gatewayCode: string })
  | (BankAccountHoldTarget & { holderType: typeof BankAccountHolderTypeValues.PAYOUT_CHANNEL });
