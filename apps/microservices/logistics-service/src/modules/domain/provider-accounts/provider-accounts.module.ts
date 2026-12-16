import { Module } from '@nestjs/common';
import { ProviderAccountsDomainRepository } from './repositories/provider-accounts.repository';
import { ProviderAccountsDomainService } from './services/provider-accounts.service';

@Module({
  providers: [ProviderAccountsDomainService, ProviderAccountsDomainRepository],
  exports: [ProviderAccountsDomainService, ProviderAccountsDomainRepository],
})
export class ProviderAccountsDomainModule {}
