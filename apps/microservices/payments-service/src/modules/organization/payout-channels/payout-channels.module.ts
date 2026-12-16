import { PayoutAccountsDomainModule } from '@domain/payout-accounts/payout-accounts.module';
import { PayoutChannelBankAccountsDomainModule } from '@domain/payout-channel-bank-accounts/payout-channel-bank-accounts.module';
import { PayoutChannelsDomainModule } from '@domain/payout-channels/payout-channels.module';
import { Module } from '@nestjs/common';
import { PayoutChannelsRootController } from './root/payout-channels-root.controller';
import { PayoutChannelsRootService } from './root/services/payout-channels-root.service';

@Module({
  imports: [PayoutChannelBankAccountsDomainModule, PayoutChannelsDomainModule, PayoutAccountsDomainModule],
  controllers: [PayoutChannelsRootController],
  providers: [PayoutChannelsRootService],
})
export class OrgPayoutChannelsModule {}
