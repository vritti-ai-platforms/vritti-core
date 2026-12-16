import type { IntercompanyBalanceResponseDto } from '@commerce/sales-invoices/dto/response/intercompany-balance-response.dto';
import { Controller, Get, Logger } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require } from '@vritti/api-sdk/auth';
import { ORG_SALES_INVOICES } from '@vritti/commerce-permissions/sales-invoices';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId } from '@/security/decorators';
import { ApiFindIntercompanyBalances } from './docs/org-sales-invoices-gateway.docs';
import { OrgSalesInvoicesGatewayService } from './services/org-sales-invoices-gateway.service';

@ApiTags('Commerce - Sales Invoices')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(ORG_SALES_INVOICES.featureCode)
@Controller('org/sales-invoices')
export class OrgSalesInvoicesGatewayController {
  private readonly logger = new Logger(OrgSalesInvoicesGatewayController.name);

  constructor(private readonly service: OrgSalesInvoicesGatewayService) {}

  // Returns what each of the organization's legal entities is owed by each other one, per currency
  @Get('intercompany-balances')
  @RequirePermission(ORG_SALES_INVOICES.view)
  @ApiFindIntercompanyBalances()
  findIntercompanyBalances(@OrgId() orgId: string): Promise<IntercompanyBalanceResponseDto[]> {
    this.logger.log('GET /commerce-api/org/sales-invoices/intercompany-balances');
    return this.service.findIntercompanyBalances(orgId);
  }
}
