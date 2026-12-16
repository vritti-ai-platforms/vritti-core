import { ProviderAccountsDomainModule } from '@domain/provider-accounts/provider-accounts.module';
import { ProvidersDomainModule } from '@domain/providers/providers.module';
import { Module } from '@nestjs/common';
import { ProvidersController } from './root/providers.controller';
import { ProvidersService } from './root/services/providers.service';

// What callers ask a provider without booking anything: which providers exist, whether typed credentials work, and a
// saved account's price and reach for a route. An account is read inside the organization the NATS headers name
@Module({
  imports: [ProvidersDomainModule, ProviderAccountsDomainModule],
  controllers: [ProvidersController],
  providers: [ProvidersService],
})
export class InternalProvidersModule {}
