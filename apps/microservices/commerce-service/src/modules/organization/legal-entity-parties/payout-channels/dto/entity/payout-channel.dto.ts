import type { LegalEntityBankAccountDto } from '@domain/party-bank-accounts/dto/entity/legal-entity-bank-account.dto';
import type { PayoutChannelRowDto } from '@/common/clients/payments.types';
import { PayoutBankDto } from '../../../payout-accounts/dto/entity/payout-account.dto';

export class PayoutChannelDto {
  id: string;
  legalEntityId: string;
  siteId: string | null;
  appId: string | null;
  channel: string | null;
  bankAccount: PayoutBankDto;
  payoutAccountIds: string[];
  createdAt: string;
  updatedAt: string;

  // Shapes a payout channel as payments keeps it with the bank account it pays into
  static from(row: PayoutChannelRowDto, bank: LegalEntityBankAccountDto): PayoutChannelDto {
    const dto = new PayoutChannelDto();
    dto.id = row.id;
    dto.legalEntityId = row.legalEntityId;
    dto.siteId = row.siteId;
    dto.appId = row.appId;
    dto.channel = row.channel;
    dto.bankAccount = PayoutBankDto.from(bank);
    dto.payoutAccountIds = row.payoutAccountIds;
    dto.createdAt = row.createdAt;
    dto.updatedAt = row.updatedAt;
    return dto;
  }
}
