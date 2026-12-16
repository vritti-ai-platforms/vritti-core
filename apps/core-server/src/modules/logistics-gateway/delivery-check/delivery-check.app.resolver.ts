import { Logger } from '@nestjs/common';
import { Args, Query, Resolver } from '@nestjs/graphql';
import { AuthType, Require } from '@vritti/api-sdk/auth';
import { SITE_CARTS } from '@vritti/commerce-permissions/carts';
import { AppTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId } from '@/security/decorators';
import { DeliveryChecksInput } from './graphql/delivery-check.input';
import { DeliveryCheck } from './graphql/delivery-check.type';
import { DeliveryCheckService } from './services/delivery-check.service';

@Resolver()
@Require(AuthType.App, AppTypeValues.GRAPHQL)
@RequireFeature(SITE_CARTS.featureCode)
export class DeliveryCheckAppResolver {
  private readonly logger = new Logger(DeliveryCheckAppResolver.name);

  constructor(private readonly service: DeliveryCheckService) {}

  // Checks whether each of the given stores delivers to a postal code, and takes cash on delivery there
  @Query(() => [DeliveryCheck], { name: 'deliveryChecks' })
  @RequirePermission(SITE_CARTS.view)
  deliveryChecks(@OrgId() orgId: string, @Args('input') input: DeliveryChecksInput): Promise<DeliveryCheck[]> {
    this.logger.log('QUERY deliveryChecks');
    return this.service.findForOrg(orgId, input.siteIds, input.postalCode) as Promise<DeliveryCheck[]>;
  }
}
