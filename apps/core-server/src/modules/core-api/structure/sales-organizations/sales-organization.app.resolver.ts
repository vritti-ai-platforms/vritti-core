import { Logger } from '@nestjs/common';
import { Query, Resolver } from '@nestjs/graphql';
import { AuthType, Require } from '@vritti/api-sdk/auth';
import { AppTypeValues } from '@/db/schema';
import { OrgId } from '@/security/decorators/org-id.decorator';
import { AppSalesOrganization } from './graphql/app-sales-organization.type';
import { SalesOrganizationAppService } from './services/sales-organization-app.service';

// Who a storefront may sell for, for an app credential.
@Resolver()
@Require(AuthType.App, AppTypeValues.GRAPHQL)
export class SalesOrganizationAppResolver {
  private readonly logger = new Logger(SalesOrganizationAppResolver.name);

  constructor(private readonly salesOrganizationAppService: SalesOrganizationAppService) {}

  // The sales organizations this credential's organization sells through, each with its channels.
  @Query(() => [AppSalesOrganization], { name: 'appSalesOrganizations' })
  appSalesOrganizations(@OrgId() orgId: string): Promise<AppSalesOrganization[]> {
    this.logger.log('QUERY appSalesOrganizations');
    return this.salesOrganizationAppService.listForApp(orgId);
  }
}
