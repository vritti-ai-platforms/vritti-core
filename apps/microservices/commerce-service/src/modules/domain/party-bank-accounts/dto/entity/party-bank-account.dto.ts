import type { PartyBankAccount } from '@/db/schema';

export class PartyBankAccountDto {
  id: string;
  partyId: string;
  accountName: string;
  countryCode: string;
  currencyCode: string | null;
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
  updatedAt: string;

  // Maps a PartyBankAccount entity to a PartyBankAccountDto
  static from(entity: PartyBankAccount): PartyBankAccountDto {
    const dto = new PartyBankAccountDto();
    dto.id = entity.id;
    dto.partyId = entity.partyId;
    dto.accountName = entity.accountName;
    dto.countryCode = entity.countryCode;
    dto.currencyCode = entity.currencyCode;
    dto.accountNumber = entity.accountNumber;
    dto.iban = entity.iban;
    dto.bankCode = entity.bankCode;
    dto.swiftCode = entity.swiftCode;
    dto.bankName = entity.bankName;
    dto.branchName = entity.branchName;
    dto.upiId = entity.upiId;
    dto.isPrimary = entity.isPrimary;
    dto.isActive = entity.isActive;
    dto.createdAt = entity.createdAt.toISOString();
    dto.updatedAt = entity.updatedAt.toISOString();
    return dto;
  }
}
