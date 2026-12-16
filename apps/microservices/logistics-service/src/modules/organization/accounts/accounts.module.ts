import { ProviderAccountsDomainModule } from '@domain/provider-accounts/provider-accounts.module';
import { ProvidersDomainModule } from '@domain/providers/providers.module';
import { Module } from '@nestjs/common';
import { AccountsRootController } from './root/accounts-root.controller';
import { AccountsRootService } from './root/services/accounts-root.service';

@Module({
  imports: [ProviderAccountsDomainModule, ProvidersDomainModule],
  controllers: [AccountsRootController],
  providers: [AccountsRootService],
})
export class OrgAccountsModule {}
