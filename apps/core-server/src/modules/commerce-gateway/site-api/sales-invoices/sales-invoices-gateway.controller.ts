import { SalesInvoicesTableQueryDto } from '@commerce/sales-invoices/dto/request/sales-invoices-table-query.dto';
import type { SalesInvoiceDetailResponseDto } from '@commerce/sales-invoices/dto/response/sales-invoice-detail-response.dto';
import type { SalesInvoiceTableResponseDto } from '@commerce/sales-invoices/dto/response/sales-invoice-table-response.dto';
import { Controller, Get, Logger, Param, ParseUUIDPipe, Query, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import { SITE_SALES_INVOICES } from '@vritti/commerce-permissions/sales-invoices';
import type { FastifyReply } from 'fastify';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId } from '@/security/decorators';
import { ApiDownloadPdf, ApiFindById, ApiGetTable } from './docs/sales-invoices-gateway.docs';
import { SalesInvoicesGatewayService } from './services/sales-invoices-gateway.service';

@ApiTags('Commerce - Sales Invoices')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(SITE_SALES_INVOICES.featureCode)
@Controller('site/sales-invoices')
export class SalesInvoicesGatewayController {
  private readonly logger = new Logger(SalesInvoicesGatewayController.name);

  constructor(private readonly service: SalesInvoicesGatewayService) {}

  // Returns one sales invoice the site issued or received, with its lines and taxes
  @Get(':id')
  @RequirePermission(SITE_SALES_INVOICES.view)
  @ApiFindById()
  findById(
    @Param('id', new ParseUUIDPipe()) id: string,
    @OrgId() orgId: string,
  ): Promise<SalesInvoiceDetailResponseDto> {
    this.logger.log(`GET /commerce-api/site/sales-invoices/${id}`);
    return this.service.findById(id, orgId);
  }

  // Returns the sales invoices the site issued, or those addressed to it, for the data table
  @Get('table')
  @RequirePermission(SITE_SALES_INVOICES.view)
  @ApiGetTable()
  getTable(
    @Query() query: SalesInvoicesTableQueryDto,
    @UserId() userId: string,
    @OrgId() orgId: string,
  ): Promise<SalesInvoiceTableResponseDto> {
    this.logger.log(`GET /commerce-api/site/sales-invoices/table?view=${query.view}`);
    return this.service.findForTable(query.view, userId, orgId);
  }

  // Streams the sales invoice as a tax invoice PDF
  @Get(':id/invoice.pdf')
  @RequirePermission(SITE_SALES_INVOICES.view)
  @ApiDownloadPdf()
  async downloadPdf(
    @Param('id', new ParseUUIDPipe()) id: string,
    @OrgId() orgId: string,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    this.logger.log(`GET /commerce-api/site/sales-invoices/${id}/invoice.pdf`);
    const { buffer, filename } = await this.service.downloadPdf(id, orgId);
    void reply
      .header('Content-Type', 'application/pdf')
      .header('Content-Disposition', `inline; filename="${filename}"`)
      .send(buffer);
  }
}
