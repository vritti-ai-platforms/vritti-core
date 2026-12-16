import type { PaymentChannelType } from '@/db/schema';
import type { PayoutChannelDetail } from '../../repositories/payout-channel-bank-accounts.repository';

export class PayoutChannelRowDto {
  id: string;
  legalEntityId: string;
  siteId: string | null;
  appId: string | null;
  channel: PaymentChannelType | null;
  bankAccountId: string;
  payoutAccountIds: string[];
  createdAt: string;
  updatedAt: string;

  // Creates a DTO from a channel with the payout accounts switched on for it
  static from(row: PayoutChannelDetail): PayoutChannelRowDto {
    const dto = new PayoutChannelRowDto();
    dto.id = row.id;
    dto.legalEntityId = row.legalEntityId;
    dto.siteId = row.siteId;
    dto.appId = row.appId;
    dto.channel = row.channel;
    dto.bankAccountId = row.bankAccountId;
    dto.payoutAccountIds = row.payoutAccountIds;
    dto.createdAt = row.createdAt.toISOString();
    dto.updatedAt = row.updatedAt.toISOString();
    return dto;
  }
}
