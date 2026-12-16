import { Module } from '@nestjs/common';
import { PayoutChannelsDomainRepository } from './repositories/payout-channels.repository';
import { PayoutChannelsDomainService } from './services/payout-channels.service';

@Module({
  providers: [PayoutChannelsDomainService, PayoutChannelsDomainRepository],
  exports: [PayoutChannelsDomainService, PayoutChannelsDomainRepository],
})
export class PayoutChannelsDomainModule {}
