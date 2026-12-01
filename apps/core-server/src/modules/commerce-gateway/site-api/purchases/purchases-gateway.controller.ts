import type { CreatedGoodsReceiptResponseDto } from '@commerce/goods-receipts/dto/response/created-goods-receipt-response.dto';
import { CreateDirectReceiptDto } from '@commerce/purchases/dto/request/create-direct-receipt.dto';
import { CreatePurchaseSupplierBillingDto } from '@commerce/purchases/dto/request/create-purchase-supplier-billing.dto';
import { DirectReceiptOpenLinesQueryDto } from '@commerce/purchases/dto/request/direct-receipt-open-lines-query.dto';
import { ReceiveWithInvoiceDto } from '@commerce/purchases/dto/request/receive-with-invoice.dto';
import { ReceiveWithInvoiceOpenLinesQueryDto } from '@commerce/purchases/dto/request/receive-with-invoice-open-lines-query.dto';
import type { CreatedPurchaseSupplierBillingResponseDto } from '@commerce/purchases/dto/response/created-purchase-supplier-billing-response.dto';
import type { DirectReceiptOpenLineResponseDto } from '@commerce/purchases/dto/response/direct-receipt-open-line-response.dto';
import type { ReceiveWithInvoiceDetailResponseDto } from '@commerce/purchases/dto/response/receive-with-invoice-detail-response.dto';
import type { ReceiveWithInvoiceOpenLineResponseDto } from '@commerce/purchases/dto/response/receive-with-invoice-open-line-response.dto';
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
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require } from '@vritti/api-sdk/auth';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { SITE_PURCHASES } from '@vritti/commerce-permissions/purchases';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import {
  ApiCreateDirectReceipt,
  ApiCreateReceiveWithInvoice,
  ApiCreateSupplierBilling,
  ApiDiscardReceiveWithInvoice,
  ApiFindDirectReceiptOpenLines,
  ApiFindReceiveWithInvoiceById,
  ApiFindReceiveWithInvoiceOpenLines,
  ApiPostReceiveWithInvoice,
  ApiUpdateReceiveWithInvoice,
} from './docs/purchases-gateway.docs';
import { PurchasesGatewayService } from './services/purchases-gateway.service';

@ApiTags('Commerce - Purchases')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(SITE_PURCHASES.featureCode)
@Controller('site/purchases')
export class PurchasesGatewayController {
  private readonly logger = new Logger(PurchasesGatewayController.name);

  constructor(private readonly service: PurchasesGatewayService) {}

  // Drafts a supplier invoice for the received goods of the supplier's POs invoiced on their own
  @Post('supplier-billing')
  @RequirePermission(SITE_PURCHASES.invoice)
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateSupplierBilling()
  createSupplierBilling(
    @Body() dto: CreatePurchaseSupplierBillingDto,
  ): Promise<CreateResponseDto<CreatedPurchaseSupplierBillingResponseDto>> {
    this.logger.log('POST /commerce-api/site/purchases/supplier-billing');
    return this.service.createSupplierBilling(dto);
  }

  // Drafts a Receive with Invoice
  @Post('receive-with-invoices')
  @RequirePermission(SITE_PURCHASES.receive)
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateReceiveWithInvoice()
  createReceiveWithInvoice(
    @Body() dto: ReceiveWithInvoiceDto,
  ): Promise<CreateResponseDto<CreatedPurchaseSupplierBillingResponseDto>> {
    this.logger.log('POST /commerce-api/site/purchases/receive-with-invoices');
    return this.service.createReceiveWithInvoice(dto);
  }

  // Drafts a direct receipt of what a supplier delivered against released allocations, across purchases
  @Post('direct-receipts')
  @RequirePermission(SITE_PURCHASES.receive)
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateDirectReceipt()
  createDirectReceipt(@Body() dto: CreateDirectReceiptDto): Promise<CreateResponseDto<CreatedGoodsReceiptResponseDto>> {
    this.logger.log('POST /commerce-api/site/purchases/direct-receipts');
    return this.service.createDirectReceipt(dto);
  }

  // Replaces a draft Receive with Invoice
  @Put('receive-with-invoices/:invoiceId')
  @RequirePermission(SITE_PURCHASES.receive)
  @ApiUpdateReceiveWithInvoice()
  updateReceiveWithInvoice(
    @Param('invoiceId', new ParseUUIDPipe()) invoiceId: string,
    @Body() dto: ReceiveWithInvoiceDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PUT /commerce-api/site/purchases/receive-with-invoices/${invoiceId}`);
    return this.service.updateReceiveWithInvoice(invoiceId, dto);
  }

  // Posts a draft Receive with Invoice
  @Post('receive-with-invoices/:invoiceId/post')
  @RequirePermission(SITE_PURCHASES.receive)
  @HttpCode(HttpStatus.OK)
  @ApiPostReceiveWithInvoice()
  postReceiveWithInvoice(@Param('invoiceId', new ParseUUIDPipe()) invoiceId: string): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/site/purchases/receive-with-invoices/${invoiceId}/post`);
    return this.service.postReceiveWithInvoice(invoiceId);
  }

  // Returns one Receive with Invoice
  @Get('receive-with-invoices/:invoiceId')
  @RequirePermission(SITE_PURCHASES.view)
  @ApiFindReceiveWithInvoiceById()
  findReceiveWithInvoiceById(
    @Param('invoiceId', new ParseUUIDPipe()) invoiceId: string,
  ): Promise<ReceiveWithInvoiceDetailResponseDto> {
    this.logger.log(`GET /commerce-api/site/purchases/receive-with-invoices/${invoiceId}`);
    return this.service.findReceiveWithInvoiceById(invoiceId);
  }

  // Returns the supplier's allocations and order lines open to receive and invoice at once
  @Get('receive-with-invoices/open-lines')
  @RequirePermission(SITE_PURCHASES.view)
  @ApiFindReceiveWithInvoiceOpenLines()
  findReceiveWithInvoiceOpenLines(
    @Query() query: ReceiveWithInvoiceOpenLinesQueryDto,
  ): Promise<ReceiveWithInvoiceOpenLineResponseDto[]> {
    this.logger.log('GET /commerce-api/site/purchases/receive-with-invoices/open-lines');
    return this.service.findReceiveWithInvoiceOpenLines(query);
  }

  // Returns the supplier's released allocations a direct receipt may still receive
  @Get('direct-receipts/open-lines')
  @RequirePermission(SITE_PURCHASES.view)
  @ApiFindDirectReceiptOpenLines()
  findDirectReceiptOpenLines(
    @Query() query: DirectReceiptOpenLinesQueryDto,
  ): Promise<DirectReceiptOpenLineResponseDto[]> {
    this.logger.log('GET /commerce-api/site/purchases/direct-receipts/open-lines');
    return this.service.findDirectReceiptOpenLines(query);
  }

  // Discards a draft Receive with Invoice
  @Delete('receive-with-invoices/:invoiceId')
  @RequirePermission(SITE_PURCHASES.receive)
  @ApiDiscardReceiveWithInvoice()
  discardReceiveWithInvoice(@Param('invoiceId', new ParseUUIDPipe()) invoiceId: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/site/purchases/receive-with-invoices/${invoiceId}`);
    return this.service.discardReceiveWithInvoice(invoiceId);
  }
}
