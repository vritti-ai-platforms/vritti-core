import type { LegalEntityBankAccountRow } from '../../repositories/party-bank-accounts.repository';
import { PartyBankAccountDto } from './party-bank-account.dto';

export class LegalEntityBankAccountDto {
  id: string;
  legalEntityId: string;
  accountName: string;
  countryCode: string;
  currencyCode: string;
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
  updatedAt: string;

  // Maps a legal entity party's account, with its legal entity, leaving out the party
  static from(row: LegalEntityBankAccountRow): LegalEntityBankAccountDto {
    return LegalEntityBankAccountDto.fromParty(PartyBankAccountDto.from(row), row.legalEntityId);
  }

  // Re-labels a party account DTO as its legal entity's
  static fromParty(account: PartyBankAccountDto, legalEntityId: string): LegalEntityBankAccountDto {
    const { partyId: _partyId, ...fields } = account;
    return Object.assign(new LegalEntityBankAccountDto(), fields, { legalEntityId });
  }
}
