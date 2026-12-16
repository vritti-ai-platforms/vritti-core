import { GatewayConfigsDomainModule } from '@domain/gateway-configs/gateway-configs.module';
import { PayoutAccountsDomainModule } from '@domain/payout-accounts/payout-accounts.module';
import { Module } from '@nestjs/common';
import { InternalGatewaysModule } from '@/modules/internal/gateways/gateways.module';
import { PayoutAccountsRootController } from './root/payout-accounts-root.controller';
import { PayoutAccountsRootService } from './root/services/payout-accounts-root.service';

@Module({
  imports: [PayoutAccountsDomainModule, GatewayConfigsDomainModule, InternalGatewaysModule],
  controllers: [PayoutAccountsRootController],
  providers: [PayoutAccountsRootService],
})
export class OrgPayoutAccountsModule {}
