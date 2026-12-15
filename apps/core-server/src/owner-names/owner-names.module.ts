import { LegalEntityDomainModule } from '@domain/legal-entity/legal-entity.module';
import { OrganizationDomainModule } from '@domain/organization/organization.module';
import { PurchasingOrganizationDomainModule } from '@domain/purchasing-organization/purchasing-organization.module';
import { SiteDomainModule } from '@domain/site/site.module';
import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CacheModule } from '@vritti/api-sdk/cache';
import { OwnerNameService } from './owner-name.service';
import { OwnerNameCacheService } from './owner-name-cache.service';
import { SiteTaxContextService } from './site-tax-context.service';

// An owning organization, legal entity, purchasing organization or site is a core concept, not a commerce one, so this sits above the gateways
// that read it.
@Global()
@Module({
  imports: [
    OrganizationDomainModule,
    LegalEntityDomainModule,
    PurchasingOrganizationDomainModule,
    SiteDomainModule,
    // Driver from validated config: lru = in-memory per-instance (default); redis = shared across instances
    CacheModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        driver: config.get<'lru' | 'redis'>('CACHE_DRIVER') ?? 'lru',
        lru: { max: 5000 },
      }),
    }),
  ],
  providers: [OwnerNameCacheService, OwnerNameService, SiteTaxContextService],
  exports: [OwnerNameCacheService, OwnerNameService, SiteTaxContextService],
})
export class OwnerNamesModule {}
