import { SalesOrganizationDomainModule } from '@domain/sales-organization/sales-organization.module';
import { Global, Module } from '@nestjs/common';
import { SalesOrgContextCacheService } from './sales-org-context-cache.service';
import { SalesOrgContextResolverService } from './sales-org-context-resolver.service';

@Global()
@Module({
  imports: [SalesOrganizationDomainModule],
  providers: [SalesOrgContextCacheService, SalesOrgContextResolverService],
  exports: [SalesOrgContextCacheService, SalesOrgContextResolverService],
})
export class SalesOrgContextModule {}
