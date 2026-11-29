import { Module } from '@nestjs/common';
import { PurchasingOrganizationDomainRepository } from './repositories/purchasing-organization.repository';
import { PurchasingOrganizationSiteDomainRepository } from './repositories/purchasing-organization-site.repository';
import { PurchasingOrganizationDomainService } from './services/purchasing-organization.service';

@Module({
  providers: [
    PurchasingOrganizationDomainService,
    PurchasingOrganizationDomainRepository,
    PurchasingOrganizationSiteDomainRepository,
  ],
  exports: [
    PurchasingOrganizationDomainService,
    PurchasingOrganizationDomainRepository,
    PurchasingOrganizationSiteDomainRepository,
  ],
})
export class PurchasingOrganizationDomainModule {}
