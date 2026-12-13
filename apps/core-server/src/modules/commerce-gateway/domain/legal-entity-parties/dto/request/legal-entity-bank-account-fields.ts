export interface LegalEntityBankAccountFields {
  accountName: string;
  accountNumber: string;
  bankCode: string;
  bankName: string;
  branchName?: string | null;
  countryCode: string;
  currencyCode: string;
}

export type LegalEntityBankAccountChanges = Partial<
  Pick<LegalEntityBankAccountFields, 'accountName' | 'accountNumber' | 'bankCode' | 'bankName' | 'branchName'>
>;
