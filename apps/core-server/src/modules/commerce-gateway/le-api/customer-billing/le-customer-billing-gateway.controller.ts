import { LeCustomerBillingTableQueryDto } from '@commerce/customer-billing/dto/request/le-customer-billing-table-query.dto';
import { RecordCustomerBillingSettlementDto } from '@commerce/customer-billing/dto/request/record-customer-billing-settlement.dto';
import { SetCustomerBillingEInvoiceDto } from '@commerce/customer-billing/dto/request/set-customer-billing-e-invoice.dto';
import type { CreatedCustomerBillingSettlementResponseDto } from '@commerce/customer-billing/dto/response/created-customer-billing-settlement-response.dto';
import type { LeCustomerBillingDetailResponseDto } from '@commerce/customer-billing/dto/response/customer-billing-detail-response.dto';
import type { CustomerBillingTableResponseDto } from '@commerce/customer-billing/dto/response/customer-billing-table-response.dto';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { LE_CUSTOMER_BILLING } from '@vritti/commerce-permissions/customer-billing';
import type { FastifyReply } from 'fastify';
import { SessionTypeValues } from '@/db/schema';
import { EnabledPermissions, RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId } from '@/security/decorators';
import {
  ApiCreateSettlement,
  ApiDownloadPdf,
  ApiFindById,
  ApiGetTable,
  ApiSetEInvoice,
} from './docs/le-customer-billing-gateway.docs';
import { LeCustomerBillingGatewayService } from './services/le-customer-billing-gateway.service';

@ApiTags('Commerce - Customer Billing')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(LE_CUSTOMER_BILLING.featureCode)
@Controller('le/customer-billing')
export class LeCustomerBillingGatewayController {
  private readonly logger = new Logger(LeCustomerBillingGatewayController.name);

  constructor(private readonly service: LeCustomerBillingGatewayService) {}

  // Records a settlement of an invoice another of our companies owes the legal entity, on both companies' books
  @Post(':id/settlements')
  @RequirePermission(LE_CUSTOMER_BILLING.settlements.add)
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateSettlement()
  createSettlement(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: RecordCustomerBillingSettlementDto,
  ): Promise<CreateResponseDto<CreatedCustomerBillingSettlementResponseDto>> {
    this.logger.log(`POST /commerce-api/le/customer-billing/${id}/settlements`);
    return this.service.createSettlement(id, dto);
  }

  // Records the tax authority's e-invoice reference on an invoice or credit note
  @Patch(':id/e-invoice')
  @RequirePermission(LE_CUSTOMER_BILLING.eInvoice.edit)
  @ApiSetEInvoice()
  setEInvoice(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SetCustomerBillingEInvoiceDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/customer-billing/${id}/e-invoice`);
    return this.service.setEInvoice(id, dto);
  }

  // Returns one customer invoice the legal entity issued or received, with its lines, taxes, credit notes and settlements
  @Get(':id')
  @RequirePermission(LE_CUSTOMER_BILLING.view)
  @ApiFindById()
  findById(
    @Param('id', new ParseUUIDPipe()) id: string,
    @OrgId() orgId: string,
    @EnabledPermissions() permissions: ReadonlySet<string>,
  ): Promise<LeCustomerBillingDetailResponseDto> {
    this.logger.log(`GET /commerce-api/le/customer-billing/${id}`);
    return this.service.findDetail(id, orgId, permissions.has(LE_CUSTOMER_BILLING.settlements.view));
  }

  // Returns the legal entity's invoices, those raised to it, or those waiting for an e-invoice reference
  @Get('table')
  @RequirePermission(LE_CUSTOMER_BILLING.view)
  @ApiGetTable()
  getTable(
    @Query() query: LeCustomerBillingTableQueryDto,
    @UserId() userId: string,
    @OrgId() orgId: string,
  ): Promise<CustomerBillingTableResponseDto> {
    this.logger.log(`GET /commerce-api/le/customer-billing/table?view=${query.view}`);
    return this.service.findForTable(query.view, userId, orgId);
  }

  // Streams the customer invoice or credit note as its PDF
  @Get(':id/invoice.pdf')
  @RequirePermission(LE_CUSTOMER_BILLING.view)
  @ApiDownloadPdf()
  async downloadPdf(
    @Param('id', new ParseUUIDPipe()) id: string,
    @OrgId() orgId: string,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    this.logger.log(`GET /commerce-api/le/customer-billing/${id}/invoice.pdf`);
    const { buffer, filename } = await this.service.downloadPdf(id, orgId);
    void reply
      .header('Content-Type', 'application/pdf')
      .header('Content-Disposition', `inline; filename="${filename}"`)
      .send(buffer);
  }
}
