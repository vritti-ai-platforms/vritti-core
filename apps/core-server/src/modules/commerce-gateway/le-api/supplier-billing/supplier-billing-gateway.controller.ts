import { LeCreateSupplierBillingDto } from '@commerce/supplier-billing/dto/request/le-create-supplier-billing.dto';
import { LeInvoiceableGoodsReceiptsQueryDto } from '@commerce/supplier-billing/dto/request/le-invoiceable-goods-receipts-query.dto';
import { LeInvoiceableOrderLinesQueryDto } from '@commerce/supplier-billing/dto/request/le-invoiceable-order-lines-query.dto';
import { RefuseSupplierBillingLineDto } from '@commerce/supplier-billing/dto/request/refuse-supplier-billing-line.dto';
import { ReleaseSupplierBillingHoldDto } from '@commerce/supplier-billing/dto/request/release-supplier-billing-hold.dto';
import { SendSupplierBillingEmailDto } from '@commerce/supplier-billing/dto/request/send-supplier-billing-email.dto';
import { SupplierBillingLineDto } from '@commerce/supplier-billing/dto/request/supplier-billing-line.dto';
import { SupplierBillingSiteParamsDto } from '@commerce/supplier-billing/dto/request/supplier-billing-site-params.dto';
import { UpdateSupplierBillingDto } from '@commerce/supplier-billing/dto/request/update-supplier-billing.dto';
import type { InvoiceableDeliveryCostResponseDto } from '@commerce/supplier-billing/dto/response/invoiceable-delivery-cost-response.dto';
import type { InvoiceableGoodsReceiptResponseDto } from '@commerce/supplier-billing/dto/response/invoiceable-goods-receipt-response.dto';
import type { InvoiceableImportsResponseDto } from '@commerce/supplier-billing/dto/response/invoiceable-imports-response.dto';
import type { InvoiceableOrderLineResponseDto } from '@commerce/supplier-billing/dto/response/invoiceable-order-line-response.dto';
import type { SupplierBillingCountsResponseDto } from '@commerce/supplier-billing/dto/response/supplier-billing-counts-response.dto';
import type {
  SupplierBillingDetailResponseDto,
  SupplierBillingResponseDto,
} from '@commerce/supplier-billing/dto/response/supplier-billing-response.dto';
import type { SupplierBillingTableResponseDto } from '@commerce/supplier-billing/dto/response/supplier-billing-table-response.dto';
import {
  Body,
  Controller,
  Delete,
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
import { LE_SUPPLIER_BILLING } from '@vritti/commerce-permissions/supplier-billing';
import type { FastifyReply } from 'fastify';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId } from '@/security/decorators';
import {
  ApiCancelSupplierBilling,
  ApiCreateSupplierBilling,
  ApiCreateSupplierBillingLine,
  ApiDeleteSupplierBilling,
  ApiDeleteSupplierBillingLine,
  ApiDownloadSupplierBillingPdf,
  ApiFindForTableSupplierBilling,
  ApiFindSupplierBillingById,
  ApiFindSupplierBillingCounts,
  ApiFindSupplierBillingInvoiceableDeliveryCosts,
  ApiFindSupplierBillingInvoiceableGoodsReceipts,
  ApiFindSupplierBillingInvoiceableImports,
  ApiFindSupplierBillingInvoiceableOrderLines,
  ApiPostSupplierBilling,
  ApiRefuseSupplierBillingLine,
  ApiReleaseSupplierBillingHold,
  ApiSendSupplierBillingEmail,
  ApiUpdateSupplierBilling,
  ApiUpdateSupplierBillingLine,
} from './docs/supplier-billing-gateway.docs';
import { SupplierBillingGatewayService } from './services/supplier-billing-gateway.service';

@ApiTags('Commerce - Supplier Billing')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(LE_SUPPLIER_BILLING.featureCode)
@Controller('le/supplier-billing')
export class SupplierBillingGatewayController {
  private readonly logger = new Logger(SupplierBillingGatewayController.name);

  constructor(private readonly service: SupplierBillingGatewayService) {}

  // Records a draft invoice of a supplier at one of the legal entity's sites
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(LE_SUPPLIER_BILLING.add)
  @ApiCreateSupplierBilling()
  create(@Body() dto: LeCreateSupplierBillingDto): Promise<CreateResponseDto<SupplierBillingResponseDto>> {
    this.logger.log('POST /commerce-api/le/supplier-billing');
    return this.service.create(dto);
  }

  // Adds an item line invoicing a received lot, or a charge line, to an invoice
  @Post(':id/lines')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(LE_SUPPLIER_BILLING.edit)
  @ApiCreateSupplierBillingLine()
  createLine(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SupplierBillingLineDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/le/supplier-billing/${id}/lines`);
    return this.service.createLine(id, dto);
  }

  // Updates an invoice's header
  @Patch(':id')
  @RequirePermission(LE_SUPPLIER_BILLING.edit)
  @ApiUpdateSupplierBilling()
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateSupplierBillingDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/supplier-billing/${id}`);
    return this.service.update(id, dto);
  }

  // Updates a line of an invoice
  @Patch(':id/lines/:lineId')
  @RequirePermission(LE_SUPPLIER_BILLING.edit)
  @ApiUpdateSupplierBillingLine()
  updateLine(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('lineId', new ParseUUIDPipe()) lineId: string,
    @Body() dto: SupplierBillingLineDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/supplier-billing/${id}/lines/${lineId}`);
    return this.service.updateLine(id, lineId, dto);
  }

  // Refuses what a line bills of goods not received, or keeps it waiting for them
  @Patch(':id/lines/:lineId/refused')
  @RequirePermission(LE_SUPPLIER_BILLING.edit)
  @ApiRefuseSupplierBillingLine()
  refuseLine(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('lineId', new ParseUUIDPipe()) lineId: string,
    @Body() dto: RefuseSupplierBillingLineDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/supplier-billing/${id}/lines/${lineId}/refused`);
    return this.service.refuseLine(id, lineId, dto);
  }

  // Posts a draft invoice, setting the final cost of the stock it invoices
  @Post(':id/post')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(LE_SUPPLIER_BILLING.post)
  @ApiPostSupplierBilling()
  post(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/le/supplier-billing/${id}/post`);
    return this.service.post(id);
  }

  // Cancels an invoice, reversing its costing and the order's invoiced quantities when it was posted
  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(LE_SUPPLIER_BILLING.cancel)
  @ApiCancelSupplierBilling()
  cancel(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/le/supplier-billing/${id}/cancel`);
    return this.service.cancel(id);
  }

  // Releases an open hold of an invoice with a reason
  @Post(':id/holds/:holdId/release')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(LE_SUPPLIER_BILLING.holds.release)
  @ApiReleaseSupplierBillingHold()
  releaseHold(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('holdId', new ParseUUIDPipe()) holdId: string,
    @Body() dto: ReleaseSupplierBillingHoldDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/le/supplier-billing/${id}/holds/${holdId}/release`);
    return this.service.releaseHold(id, holdId, dto);
  }

  // Emails a posted self-invoice with its PDF to the supplier
  @Post(':id/send-email')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(LE_SUPPLIER_BILLING.send)
  @ApiSendSupplierBillingEmail()
  sendEmail(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SendSupplierBillingEmailDto,
    @OrgId() orgId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/le/supplier-billing/${id}/send-email`);
    return this.service.sendEmail(id, dto, orgId);
  }

  // Returns an invoice with its lines and holds
  @Get(':id')
  @RequirePermission(LE_SUPPLIER_BILLING.view)
  @ApiFindSupplierBillingById()
  findById(
    @Param('id', new ParseUUIDPipe()) id: string,
    @OrgId() orgId: string,
  ): Promise<SupplierBillingDetailResponseDto> {
    this.logger.log(`GET /commerce-api/le/supplier-billing/${id}`);
    return this.service.findById(id, orgId);
  }

  // Returns the invoices of the legal entity's sites for the data table
  @Get('table')
  @RequirePermission(LE_SUPPLIER_BILLING.view)
  @ApiFindForTableSupplierBilling()
  findForTable(@UserId() userId: string, @OrgId() orgId: string): Promise<SupplierBillingTableResponseDto> {
    this.logger.log('GET /commerce-api/le/supplier-billing/table');
    return this.service.findForTable(userId, orgId);
  }

  // Returns a supplier's posted receipt lots at one of the legal entity's sites still to invoice, for an invoice's line picker
  @Get('invoiceable-goods-receipts/sites/:siteId')
  @RequirePermission(LE_SUPPLIER_BILLING.view)
  @ApiFindSupplierBillingInvoiceableGoodsReceipts()
  findInvoiceableGoodsReceipts(
    @Param() { siteId }: SupplierBillingSiteParamsDto,
    @Query() query: LeInvoiceableGoodsReceiptsQueryDto,
  ): Promise<InvoiceableGoodsReceiptResponseDto[]> {
    this.logger.log(`GET /commerce-api/le/supplier-billing/invoiceable-goods-receipts/sites/${siteId}`);
    return this.service.findInvoiceableGoodsReceipts(siteId, query);
  }

  // Returns a supplier's order lines at one of the legal entity's sites that can be invoiced before the goods come
  @Get('invoiceable-order-lines/sites/:siteId')
  @RequirePermission(LE_SUPPLIER_BILLING.view)
  @ApiFindSupplierBillingInvoiceableOrderLines()
  findInvoiceableOrderLines(
    @Param() { siteId }: SupplierBillingSiteParamsDto,
    @Query() query: LeInvoiceableOrderLinesQueryDto,
  ): Promise<InvoiceableOrderLineResponseDto[]> {
    this.logger.log(`GET /commerce-api/le/supplier-billing/invoiceable-order-lines/sites/${siteId}`);
    return this.service.findInvoiceableOrderLines(siteId, query);
  }

  // Returns what goods receipts took of freight, insurance and customs that an invoice can settle, for its line picker
  @Get(':id/invoiceable-delivery-costs')
  @RequirePermission(LE_SUPPLIER_BILLING.view)
  @ApiFindSupplierBillingInvoiceableDeliveryCosts()
  findInvoiceableDeliveryCosts(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<InvoiceableDeliveryCostResponseDto[]> {
    this.logger.log(`GET /commerce-api/le/supplier-billing/${id}/invoiceable-delivery-costs`);
    return this.service.findInvoiceableDeliveryCosts(id);
  }

  // Returns what of import consignments an invoice can charge, for its line pickers
  @Get(':id/invoiceable-imports')
  @RequirePermission(LE_SUPPLIER_BILLING.view)
  @ApiFindSupplierBillingInvoiceableImports()
  findInvoiceableImports(@Param('id', new ParseUUIDPipe()) id: string): Promise<InvoiceableImportsResponseDto> {
    this.logger.log(`GET /commerce-api/le/supplier-billing/${id}/invoiceable-imports`);
    return this.service.findInvoiceableImports(id);
  }

  // Counts an invoice's lines and holds, one per tab of its detail page
  @Get(':id/counts')
  @RequirePermission(LE_SUPPLIER_BILLING.view)
  @ApiFindSupplierBillingCounts()
  findCounts(@Param('id', new ParseUUIDPipe()) id: string): Promise<SupplierBillingCountsResponseDto> {
    this.logger.log(`GET /commerce-api/le/supplier-billing/${id}/counts`);
    return this.service.findCounts(id);
  }

  // Streams a posted self-invoice as a PDF
  @Get(':id/pdf')
  @RequirePermission(LE_SUPPLIER_BILLING.view)
  @ApiDownloadSupplierBillingPdf()
  async downloadPdf(
    @Param('id', new ParseUUIDPipe()) id: string,
    @OrgId() orgId: string,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    this.logger.log(`GET /commerce-api/le/supplier-billing/${id}/pdf`);
    const { buffer, filename } = await this.service.downloadPdf(id, orgId);
    void reply
      .header('Content-Type', 'application/pdf')
      .header('Content-Disposition', `inline; filename="${filename}"`)
      .send(buffer);
  }

  // Deletes a draft invoice
  @Delete(':id')
  @RequirePermission(LE_SUPPLIER_BILLING.delete)
  @ApiDeleteSupplierBilling()
  delete(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/le/supplier-billing/${id}`);
    return this.service.delete(id);
  }

  // Removes a line from an invoice
  @Delete(':id/lines/:lineId')
  @RequirePermission(LE_SUPPLIER_BILLING.edit)
  @ApiDeleteSupplierBillingLine()
  deleteLine(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('lineId', new ParseUUIDPipe()) lineId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/le/supplier-billing/${id}/lines/${lineId}`);
    return this.service.deleteLine(id, lineId);
  }
}
