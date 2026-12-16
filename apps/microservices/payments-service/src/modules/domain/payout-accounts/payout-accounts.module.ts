import { Module } from '@nestjs/common';
import { PayoutAccountsDomainRepository } from './repositories/payout-accounts.repository';
import { PayoutAccountsDomainService } from './services/payout-accounts.service';

@Module({
  providers: [PayoutAccountsDomainService, PayoutAccountsDomainRepository],
  exports: [PayoutAccountsDomainService, PayoutAccountsDomainRepository],
})
export class PayoutAccountsDomainModule {}
