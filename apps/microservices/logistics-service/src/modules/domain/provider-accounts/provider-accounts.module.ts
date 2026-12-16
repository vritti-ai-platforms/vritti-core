import { Module } from '@nestjs/common';
import { CredentialsCryptoService } from '@/common/services/credentials-crypto.service';
import { ProviderAccountsDomainRepository } from './repositories/provider-accounts.repository';
import { ProviderAccountsDomainService } from './services/provider-accounts.service';

@Module({
  providers: [ProviderAccountsDomainService, ProviderAccountsDomainRepository, CredentialsCryptoService],
  exports: [ProviderAccountsDomainService, ProviderAccountsDomainRepository],
})
export class ProviderAccountsDomainModule {}
