import { LegalEntityDomainModule } from '@domain/legal-entity/legal-entity.module';
import { PurchasingOrganizationDomainModule } from '@domain/purchasing-organization/purchasing-organization.module';
import { UserDomainModule } from '@domain/user/user.module';
import { Module } from '@nestjs/common';
import { SalesOrgContextModule } from '@/context/sales-org-context/sales-org-context.module';
import { AppDomainModule } from '@/modules/domain/app/app.module';
import { OrganizationDomainModule } from '@/modules/domain/organization/organization.module';
import { SiteDomainModule } from '@/modules/domain/site/site.module';
import { CoreSelectApiController } from './select-api.controller';
import { CoreSelectApiResolver } from './select-api.resolver';
import { LegalEntitySelectApiService } from './services/legal-entity-select-api.service';
import { PurchasingOrgSelectApiService } from './services/purchasing-org-select-api.service';
import { SiteSelectApiService } from './services/site-select-api.service';

@Module({
  imports: [
    AppDomainModule,
    UserDomainModule,
    SiteDomainModule,
    LegalEntityDomainModule,
    PurchasingOrganizationDomainModule,
    OrganizationDomainModule,
    SalesOrgContextModule,
  ],
  controllers: [CoreSelectApiController],
  providers: [CoreSelectApiResolver, SiteSelectApiService, LegalEntitySelectApiService, PurchasingOrgSelectApiService],
})
export class CoreSelectApiModule {}
