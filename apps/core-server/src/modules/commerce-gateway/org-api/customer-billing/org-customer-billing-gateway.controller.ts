import type { IntercompanyBalanceResponseDto } from '@commerce/customer-billing/dto/response/intercompany-balance-response.dto';
import { Controller, Get, Logger } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require } from '@vritti/api-sdk/auth';
import { ORG_CUSTOMER_BILLING } from '@vritti/commerce-permissions/customer-billing';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId } from '@/security/decorators';
import { ApiFindIntercompanyBalances } from './docs/org-customer-billing-gateway.docs';
import { OrgCustomerBillingGatewayService } from './services/org-customer-billing-gateway.service';

@ApiTags('Commerce - Customer Billing')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(ORG_CUSTOMER_BILLING.featureCode)
@Controller('org/customer-billing')
export class OrgCustomerBillingGatewayController {
  private readonly logger = new Logger(OrgCustomerBillingGatewayController.name);

  constructor(private readonly service: OrgCustomerBillingGatewayService) {}

  // Returns what each of the organization's legal entities is owed by each other one, per currency
  @Get('intercompany-balances')
  @RequirePermission(ORG_CUSTOMER_BILLING.view)
  @ApiFindIntercompanyBalances()
  findIntercompanyBalances(@OrgId() orgId: string): Promise<IntercompanyBalanceResponseDto[]> {
    this.logger.log('GET /commerce-api/org/customer-billing/intercompany-balances');
    return this.service.findIntercompanyBalances(orgId);
  }
}
