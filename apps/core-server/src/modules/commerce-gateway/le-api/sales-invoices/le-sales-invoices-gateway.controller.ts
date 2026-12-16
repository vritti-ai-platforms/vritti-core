import { LeSalesInvoicesTableQueryDto } from '@commerce/sales-invoices/dto/request/le-sales-invoices-table-query.dto';
import { RecordSalesInvoiceSettlementDto } from '@commerce/sales-invoices/dto/request/record-sales-invoice-settlement.dto';
import { SetSalesInvoiceEInvoiceDto } from '@commerce/sales-invoices/dto/request/set-sales-invoice-e-invoice.dto';
import type { CreatedSalesInvoiceSettlementResponseDto } from '@commerce/sales-invoices/dto/response/created-sales-invoice-settlement-response.dto';
import type { LeSalesInvoiceDetailResponseDto } from '@commerce/sales-invoices/dto/response/sales-invoice-detail-response.dto';
import type { SalesInvoiceTableResponseDto } from '@commerce/sales-invoices/dto/response/sales-invoice-table-response.dto';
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
import { LE_SALES_INVOICES } from '@vritti/commerce-permissions/sales-invoices';
import type { FastifyReply } from 'fastify';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId } from '@/security/decorators';
import {
  ApiCreateSettlement,
  ApiDownloadPdf,
  ApiFindById,
  ApiGetTable,
  ApiSetEInvoice,
} from './docs/le-sales-invoices-gateway.docs';
import { LeSalesInvoicesGatewayService } from './services/le-sales-invoices-gateway.service';

@ApiTags('Commerce - Sales Invoices')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(LE_SALES_INVOICES.featureCode)
@Controller('le/sales-invoices')
export class LeSalesInvoicesGatewayController {
  private readonly logger = new Logger(LeSalesInvoicesGatewayController.name);

  constructor(private readonly service: LeSalesInvoicesGatewayService) {}

  // Records a settlement of an invoice another of our companies owes the legal entity, on both companies' books
  @Post(':id/settlements')
  @RequirePermission(LE_SALES_INVOICES.settlements.add)
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateSettlement()
  createSettlement(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: RecordSalesInvoiceSettlementDto,
  ): Promise<CreateResponseDto<CreatedSalesInvoiceSettlementResponseDto>> {
    this.logger.log(`POST /commerce-api/le/sales-invoices/${id}/settlements`);
    return this.service.createSettlement(id, dto);
  }

  // Records the tax authority's e-invoice reference on an invoice or credit note
  @Patch(':id/e-invoice')
  @RequirePermission(LE_SALES_INVOICES.edit)
  @ApiSetEInvoice()
  setEInvoice(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SetSalesInvoiceEInvoiceDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/sales-invoices/${id}/e-invoice`);
    return this.service.setEInvoice(id, dto);
  }

  // Returns one sales invoice the legal entity issued or received, with its lines, taxes, credit notes and settlements
  @Get(':id')
  @RequirePermission(LE_SALES_INVOICES.view)
  @ApiFindById()
  findById(
    @Param('id', new ParseUUIDPipe()) id: string,
    @OrgId() orgId: string,
  ): Promise<LeSalesInvoiceDetailResponseDto> {
    this.logger.log(`GET /commerce-api/le/sales-invoices/${id}`);
    return this.service.findById(id, orgId);
  }

  // Returns the legal entity's invoices, those raised to it, or those waiting for an e-invoice reference
  @Get('table')
  @RequirePermission(LE_SALES_INVOICES.view)
  @ApiGetTable()
  getTable(
    @Query() query: LeSalesInvoicesTableQueryDto,
    @UserId() userId: string,
    @OrgId() orgId: string,
  ): Promise<SalesInvoiceTableResponseDto> {
    this.logger.log(`GET /commerce-api/le/sales-invoices/table?view=${query.view}`);
    return this.service.findForTable(query.view, userId, orgId);
  }

  // Streams the sales invoice or credit note as its PDF
  @Get(':id/invoice.pdf')
  @RequirePermission(LE_SALES_INVOICES.view)
  @ApiDownloadPdf()
  async downloadPdf(
    @Param('id', new ParseUUIDPipe()) id: string,
    @OrgId() orgId: string,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    this.logger.log(`GET /commerce-api/le/sales-invoices/${id}/invoice.pdf`);
    const { buffer, filename } = await this.service.downloadPdf(id, orgId);
    void reply
      .header('Content-Type', 'application/pdf')
      .header('Content-Disposition', `inline; filename="${filename}"`)
      .send(buffer);
  }
}
