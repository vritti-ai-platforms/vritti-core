import { Module } from '@nestjs/common';
import { SalesAreaDomainRepository } from './repositories/sales-area.repository';
import { SalesOrganizationDomainRepository } from './repositories/sales-organization.repository';
import { SalesOrganizationChannelDomainRepository } from './repositories/sales-organization-channel.repository';
import { SalesOrganizationDivisionDomainRepository } from './repositories/sales-organization-division.repository';
import { SalesAreaDomainService } from './services/sales-area.service';
import { SalesOrganizationDomainService } from './services/sales-organization.service';

@Module({
  providers: [
    SalesOrganizationDomainService,
    SalesAreaDomainService,
    SalesOrganizationDomainRepository,
    SalesAreaDomainRepository,
    SalesOrganizationDivisionDomainRepository,
    SalesOrganizationChannelDomainRepository,
  ],
  exports: [
    SalesOrganizationDomainService,
    SalesAreaDomainService,
    SalesOrganizationDomainRepository,
    SalesAreaDomainRepository,
    SalesOrganizationChannelDomainRepository,
  ],
})
export class SalesOrganizationDomainModule {}
