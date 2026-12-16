import { Module } from '@nestjs/common';
import { PayoutChannelBankAccountsDomainRepository } from './repositories/payout-channel-bank-accounts.repository';
import { PayoutChannelBankAccountsDomainService } from './services/payout-channel-bank-accounts.service';

@Module({
  providers: [PayoutChannelBankAccountsDomainService, PayoutChannelBankAccountsDomainRepository],
  exports: [PayoutChannelBankAccountsDomainService, PayoutChannelBankAccountsDomainRepository],
})
export class PayoutChannelBankAccountsDomainModule {}
