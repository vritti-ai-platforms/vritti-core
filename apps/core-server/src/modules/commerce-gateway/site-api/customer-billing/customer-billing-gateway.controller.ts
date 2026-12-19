import { CustomerBillingTableQueryDto } from '@commerce/customer-billing/dto/request/customer-billing-table-query.dto';
import type { CustomerBillingDetailResponseDto } from '@commerce/customer-billing/dto/response/customer-billing-detail-response.dto';
import type { CustomerBillingTableResponseDto } from '@commerce/customer-billing/dto/response/customer-billing-table-response.dto';
import { Controller, Get, Logger, Param, ParseUUIDPipe, Query, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import { SITE_CUSTOMER_BILLING } from '@vritti/commerce-permissions/customer-billing';
import type { FastifyReply } from 'fastify';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId } from '@/security/decorators';
import { ApiDownloadPdf, ApiFindById, ApiGetTable } from './docs/customer-billing-gateway.docs';
import { CustomerBillingGatewayService } from './services/customer-billing-gateway.service';

@ApiTags('Commerce - Customer Billing')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(SITE_CUSTOMER_BILLING.featureCode)
@Controller('site/customer-billing')
export class CustomerBillingGatewayController {
  private readonly logger = new Logger(CustomerBillingGatewayController.name);

  constructor(private readonly service: CustomerBillingGatewayService) {}

  // Returns one customer invoice the site issued or received, with its lines and taxes
  @Get(':id')
  @RequirePermission(SITE_CUSTOMER_BILLING.view)
  @ApiFindById()
  findById(
    @Param('id', new ParseUUIDPipe()) id: string,
    @OrgId() orgId: string,
  ): Promise<CustomerBillingDetailResponseDto> {
    this.logger.log(`GET /commerce-api/site/customer-billing/${id}`);
    return this.service.findById(id, orgId);
  }

  // Returns the customer invoices the site issued, or those addressed to it, for the data table
  @Get('table')
  @RequirePermission(SITE_CUSTOMER_BILLING.view)
  @ApiGetTable()
  getTable(
    @Query() query: CustomerBillingTableQueryDto,
    @UserId() userId: string,
    @OrgId() orgId: string,
  ): Promise<CustomerBillingTableResponseDto> {
    this.logger.log(`GET /commerce-api/site/customer-billing/table?view=${query.view}`);
    return this.service.findForTable(query.view, userId, orgId);
  }

  // Streams the customer invoice as a tax invoice PDF
  @Get(':id/invoice.pdf')
  @RequirePermission(SITE_CUSTOMER_BILLING.view)
  @ApiDownloadPdf()
  async downloadPdf(
    @Param('id', new ParseUUIDPipe()) id: string,
    @OrgId() orgId: string,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    this.logger.log(`GET /commerce-api/site/customer-billing/${id}/invoice.pdf`);
    const { buffer, filename } = await this.service.downloadPdf(id, orgId);
    void reply
      .header('Content-Type', 'application/pdf')
      .header('Content-Disposition', `inline; filename="${filename}"`)
      .send(buffer);
  }
}
