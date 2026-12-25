import { PurchasingOrganizationDomainModule } from '@domain/purchasing-organization/purchasing-organization.module';
import { UserRoleDomainModule } from '@domain/user-role/user-role.module';
import { Global, Module } from '@nestjs/common';
import { PurchasingOrgContextCacheService } from './purchasing-org-context-cache.service';
import { PurchasingOrgContextResolverService } from './purchasing-org-context-resolver.service';

@Global()
@Module({
  imports: [PurchasingOrganizationDomainModule, UserRoleDomainModule],
  providers: [PurchasingOrgContextCacheService, PurchasingOrgContextResolverService],
  exports: [PurchasingOrgContextCacheService, PurchasingOrgContextResolverService],
})
export class PurchasingOrgContextModule {}
