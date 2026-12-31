import type { CreatedGoodsReceiptResponseDto } from '@commerce/goods-receipts/dto/response/created-goods-receipt-response.dto';
import type { GoodsReceiptTableResponseDto } from '@commerce/goods-receipts/dto/response/goods-receipt-table-response.dto';
import type { InboundDeliveryTableResponseDto } from '@commerce/inbound-deliveries/dto/response/inbound-delivery-table-response.dto';
import { ReceivePurchaseOrderDto } from '@commerce/purchase-orders/dto/request/receive-purchase-order.dto';
import type { PurchaseOrderCountsResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-counts-response.dto';
import type { PurchaseOrderDeliveryCostsResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-delivery-costs-response.dto';
import type { PurchaseOrderDetailResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-detail-response.dto';
import type { PurchaseOrderItemTableResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-item-table-response.dto';
import type { PurchaseOrderProblemsResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-problems-response.dto';
import type { PurchaseOrderScheduleLineResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-schedule-line-response.dto';
import type { PurchaseOrderSupplyCostResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-supply-cost-response.dto';
import type { PurchaseOrderTableResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-table-response.dto';
import type { PurchaseOrderBillingSummaryResponseDto } from '@commerce/supplier-billing/dto/response/purchase-order-billing-summary-response.dto';
import type { SupplierBillingTableResponseDto } from '@commerce/supplier-billing/dto/response/supplier-billing-table-response.dto';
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
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { SITE_GOODS_RECEIPTS } from '@vritti/commerce-permissions/goods-receipts';
import { SITE_PURCHASE_ORDERS } from '@vritti/commerce-permissions/purchase-orders';
import type { FastifyReply } from 'fastify';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId } from '@/security/decorators';
import {
  ApiCompleteDelivery,
  ApiDownloadPdf,
  ApiFindById,
  ApiFindDeliveryCosts,
  ApiFindForTablePurchaseOrderBilling,
  ApiFindGoodsReceiptTable,
  ApiFindInboundDeliveryTable,
  ApiFindItemIds,
  ApiFindItemsTable,
  ApiFindProblems,
  ApiFindPurchaseOrderBillingSummary,
  ApiFindPurchaseOrderCounts,
  ApiFindScheduleLines,
  ApiFindSupplyCost,
  ApiGetTable,
  ApiReceive,
} from './docs/purchase-orders-gateway.docs';
import { PurchaseOrdersGatewayService } from './services/purchase-orders-gateway.service';

@ApiTags('Commerce - Purchase Orders')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(SITE_PURCHASE_ORDERS.featureCode)
@Controller('site/purchase-orders')
export class PurchaseOrdersGatewayController {
  private readonly logger = new Logger(PurchaseOrdersGatewayController.name);

  constructor(private readonly service: PurchaseOrdersGatewayService) {}

  // Drafts a goods receipt of a confirmed purchase order's open lines through a delivery created behind it
  @Post(':id/receive')
  @RequirePermission(SITE_GOODS_RECEIPTS.add)
  @HttpCode(HttpStatus.CREATED)
  @ApiReceive()
  receive(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ReceivePurchaseOrderDto,
  ): Promise<CreateResponseDto<CreatedGoodsReceiptResponseDto>> {
    this.logger.log(`POST /commerce-api/site/purchase-orders/${id}/receive`);
    return this.service.receive(id, dto);
  }

  // Marks a purchase order delivery completed — no further receipts expected
  @Patch(':id/complete-delivery')
  @RequirePermission(SITE_PURCHASE_ORDERS.complete)
  @ApiCompleteDelivery()
  completeDelivery(@Param('id') id: string): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/site/purchase-orders/${id}/complete-delivery`);
    return this.service.completeDelivery(id);
  }

  // Returns one purchase order with its approval history and what the user may do with its approval
  @Get(':id')
  @RequirePermission(SITE_PURCHASE_ORDERS.view)
  @ApiFindById()
  findById(@Param('id') id: string, @OrgId() orgId: string): Promise<PurchaseOrderDetailResponseDto> {
    this.logger.log(`GET /commerce-api/site/purchase-orders/${id}`);
    return this.service.findById(id, orgId);
  }

  // Returns the site's purchase orders for the data table
  @Get('table')
  @RequirePermission(SITE_PURCHASE_ORDERS.view)
  @ApiGetTable()
  getTable(@UserId() userId: string, @OrgId() orgId: string): Promise<PurchaseOrderTableResponseDto> {
    this.logger.log('GET /commerce-api/site/purchase-orders/table');
    return this.service.findForTable(userId, orgId);
  }

  // Returns a purchase order's lines for the data table
  @Get(':id/items/table')
  @RequirePermission(SITE_PURCHASE_ORDERS.view)
  @ApiFindItemsTable()
  findItemsTable(@Param('id') id: string, @UserId() userId: string): Promise<PurchaseOrderItemTableResponseDto> {
    this.logger.log(`GET /commerce-api/site/purchase-orders/${id}/items/table`);
    return this.service.findItemsTable(id, userId);
  }

  // Returns the goods receipts counted against a purchase order, for the data table
  @Get(':id/goods-receipts/table')
  @RequirePermission(SITE_PURCHASE_ORDERS.view)
  @ApiFindGoodsReceiptTable()
  findGoodsReceiptTable(@Param('id') id: string, @UserId() userId: string): Promise<GoodsReceiptTableResponseDto> {
    this.logger.log(`GET /commerce-api/site/purchase-orders/${id}/goods-receipts/table`);
    return this.service.findGoodsReceiptTable(id, userId);
  }

  // Returns the inbound deliveries carrying a line of a purchase order, for the data table
  @Get(':id/inbound-deliveries/table')
  @RequirePermission(SITE_PURCHASE_ORDERS.view)
  @ApiFindInboundDeliveryTable()
  findInboundDeliveryTable(
    @Param('id') id: string,
    @UserId() userId: string,
  ): Promise<InboundDeliveryTableResponseDto> {
    this.logger.log(`GET /commerce-api/site/purchase-orders/${id}/inbound-deliveries/table`);
    return this.service.findInboundDeliveryTable(id, userId);
  }

  // Returns the invoices with a line invoicing the purchase order for the data table
  @Get(':id/billing/table')
  @RequirePermission(SITE_PURCHASE_ORDERS.billing.view)
  @ApiFindForTablePurchaseOrderBilling()
  getInvoicesTable(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
    @OrgId() orgId: string,
  ): Promise<SupplierBillingTableResponseDto> {
    this.logger.log(`GET /commerce-api/site/purchase-orders/${id}/billing/table`);
    return this.service.findInvoicesTable(id, userId, orgId);
  }

  // Streams the purchase order as a PDF
  @Get(':id/pdf')
  @RequirePermission(SITE_PURCHASE_ORDERS.view)
  @ApiDownloadPdf()
  async downloadPdf(@Param('id') id: string, @OrgId() orgId: string, @Res() reply: FastifyReply): Promise<void> {
    this.logger.log(`GET /commerce-api/site/purchase-orders/${id}/pdf`);
    const { buffer, filename } = await this.service.downloadPdf(id, orgId);
    void reply
      .header('Content-Type', 'application/pdf')
      .header('Content-Disposition', `inline; filename="${filename}"`)
      .send(buffer);
  }

  // Returns a purchase order's delivery costs
  @Get(':id/delivery-costs')
  @RequirePermission(SITE_PURCHASE_ORDERS.view)
  @ApiFindDeliveryCosts()
  findDeliveryCosts(@Param('id', new ParseUUIDPipe()) id: string): Promise<PurchaseOrderDeliveryCostsResponseDto> {
    this.logger.log(`GET /commerce-api/site/purchase-orders/${id}/delivery-costs`);
    return this.service.findDeliveryCosts(id);
  }

  // Returns the inventory items ordered on a purchase order
  @Get(':id/items/ids')
  @RequirePermission(SITE_PURCHASE_ORDERS.view)
  @ApiFindItemIds()
  findItemIds(@Param('id') id: string): Promise<string[]> {
    this.logger.log(`GET /commerce-api/site/purchase-orders/${id}/items/ids`);
    return this.service.findItemIds(id);
  }

  // Returns the schedule lines of a purchase order line with the purchases they order for and how far each is filled
  @Get(':id/items/:itemId/schedule-lines')
  @RequirePermission(SITE_PURCHASE_ORDERS.view)
  @ApiFindScheduleLines()
  findScheduleLines(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
  ): Promise<PurchaseOrderScheduleLineResponseDto[]> {
    this.logger.log(`GET /commerce-api/site/purchase-orders/${id}/items/${itemId}/schedule-lines`);
    return this.service.findScheduleLines(id, itemId);
  }

  // Returns the flags raised on a purchase order's receipts and the open holds on its invoice lines, grouped by order line
  @Get(':id/problems')
  @RequirePermission(SITE_PURCHASE_ORDERS.view)
  @ApiFindProblems()
  findProblems(@Param('id', new ParseUUIDPipe()) id: string): Promise<PurchaseOrderProblemsResponseDto> {
    this.logger.log(`GET /commerce-api/site/purchase-orders/${id}/problems`);
    return this.service.findProblems(id);
  }

  // Returns what a purchase order's goods cost the site of ours that supplies them when no invoice follows
  @Get(':id/supply-cost')
  @RequirePermission(SITE_PURCHASE_ORDERS.view)
  @ApiFindSupplyCost()
  findSupplyCost(
    @Param('id', new ParseUUIDPipe()) id: string,
    @OrgId() orgId: string,
  ): Promise<PurchaseOrderSupplyCostResponseDto> {
    this.logger.log(`GET /commerce-api/site/purchase-orders/${id}/supply-cost`);
    return this.service.findSupplyCost(id, orgId);
  }

  // Rolls the purchase order's invoices up into counts and the share of the due quantity invoiced
  @Get(':id/billing/summary')
  @RequirePermission(SITE_PURCHASE_ORDERS.billing.view)
  @ApiFindPurchaseOrderBillingSummary()
  getInvoicesSummary(@Param('id', new ParseUUIDPipe()) id: string): Promise<PurchaseOrderBillingSummaryResponseDto> {
    this.logger.log(`GET /commerce-api/site/purchase-orders/${id}/billing/summary`);
    return this.service.findInvoicesSummary(id);
  }

  // Counts a purchase order's lines and the deliveries, receipts and invoices on them, one per tab of its detail page
  @Get(':id/counts')
  @RequirePermission(SITE_PURCHASE_ORDERS.view)
  @ApiFindPurchaseOrderCounts()
  findCounts(@Param('id', new ParseUUIDPipe()) id: string): Promise<PurchaseOrderCountsResponseDto> {
    this.logger.log(`GET /commerce-api/site/purchase-orders/${id}/counts`);
    return this.service.findCounts(id);
  }
}
