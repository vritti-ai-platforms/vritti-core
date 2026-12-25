import { LegalEntityDomainModule } from '@domain/legal-entity/legal-entity.module';
import { OrganizationDomainModule } from '@domain/organization/organization.module';
import { PurchasingOrganizationDomainModule } from '@domain/purchasing-organization/purchasing-organization.module';
import { SalesOrganizationDomainModule } from '@domain/sales-organization/sales-organization.module';
import { SiteDomainModule } from '@domain/site/site.module';
import { Global, Module } from '@nestjs/common';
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
    SalesOrganizationDomainModule,
    SiteDomainModule,
  ],
  providers: [OwnerNameCacheService, OwnerNameService, SiteTaxContextService],
  exports: [OwnerNameCacheService, OwnerNameService, SiteTaxContextService],
})
export class OwnerNamesModule {}
