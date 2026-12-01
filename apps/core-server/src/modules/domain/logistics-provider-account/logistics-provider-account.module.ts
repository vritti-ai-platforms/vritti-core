import { Module } from '@nestjs/common';
import { PaymentCredentialsCryptoService } from '@/services/payment-credentials-crypto.service';
import { LogisticsProviderAccountDomainRepository } from './repositories/logistics-provider-account.repository';
import { LogisticsProviderAccountDomainService } from './services/logistics-provider-account.service';

@Module({
  providers: [
    LogisticsProviderAccountDomainService,
    LogisticsProviderAccountDomainRepository,
    PaymentCredentialsCryptoService,
  ],
  exports: [LogisticsProviderAccountDomainService, LogisticsProviderAccountDomainRepository],
})
export class LogisticsProviderAccountDomainModule {}
