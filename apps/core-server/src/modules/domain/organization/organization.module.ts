import { forwardRef, Module } from '@nestjs/common';
import { CatalogDomainModule } from '../catalog/catalog.module';
import { MediaDomainModule } from '../media/media.module';
import { SiteDomainModule } from '../site/site.module';
import { DistributionChannelDomainRepository } from './repositories/distribution-channel.repository';
import { DivisionDomainRepository } from './repositories/division.repository';
import { OrgServiceDomainRepository } from './repositories/org-service.repository';
import { OrganizationDomainRepository } from './repositories/organization.repository';
import { RoleDomainRepository } from './repositories/role.repository';
import { DistributionChannelDomainService } from './services/distribution-channel.service';
import { DivisionDomainService } from './services/division.service';
import { OrganizationDomainService } from './services/organization.service';
import { RoleDomainService } from './services/role.service';

@Module({
  imports: [SiteDomainModule, CatalogDomainModule, forwardRef(() => MediaDomainModule)],
  providers: [
    OrganizationDomainService,
    OrganizationDomainRepository,
    OrgServiceDomainRepository,
    RoleDomainService,
    RoleDomainRepository,
    DivisionDomainService,
    DivisionDomainRepository,
    DistributionChannelDomainService,
    DistributionChannelDomainRepository,
  ],
  exports: [
    OrganizationDomainService,
    OrganizationDomainRepository,
    OrgServiceDomainRepository,
    RoleDomainService,
    RoleDomainRepository,
    DivisionDomainService,
    DivisionDomainRepository,
    DistributionChannelDomainService,
    DistributionChannelDomainRepository,
  ],
})
export class OrganizationDomainModule {}
