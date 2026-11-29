import { PurchasingOrganizationDomainModule } from '@domain/purchasing-organization/purchasing-organization.module';
import { UserRoleDomainModule } from '@domain/user-role/user-role.module';
import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CacheModule } from '@vritti/api-sdk/cache';
import { PurchasingOrgContextCacheService } from './purchasing-org-context-cache.service';
import { PurchasingOrgContextResolverService } from './purchasing-org-context-resolver.service';

@Global()
@Module({
  imports: [
    PurchasingOrganizationDomainModule,
    UserRoleDomainModule,
    // Driver from validated config: lru = in-memory per-instance (default); redis = shared across instances
    CacheModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        driver: config.get<'lru' | 'redis'>('CACHE_DRIVER') ?? 'lru',
        lru: { max: 5000 },
      }),
    }),
  ],
  providers: [PurchasingOrgContextCacheService, PurchasingOrgContextResolverService],
  exports: [PurchasingOrgContextCacheService, PurchasingOrgContextResolverService],
})
export class PurchasingOrgContextModule {}
