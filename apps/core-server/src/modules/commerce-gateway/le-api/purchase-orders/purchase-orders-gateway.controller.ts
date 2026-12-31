import type { CreatedGoodsReceiptResponseDto } from '@commerce/goods-receipts/dto/response/created-goods-receipt-response.dto';
import type { GoodsReceiptTableResponseDto } from '@commerce/goods-receipts/dto/response/goods-receipt-table-response.dto';
import type { InboundDeliveryTableResponseDto } from '@commerce/inbound-deliveries/dto/response/inbound-delivery-table-response.dto';
import { AddPurchaseOrderItemDto } from '@commerce/purchase-orders/dto/request/add-purchase-order-item.dto';
import { ChangePurchaseOrderExchangeRateDto } from '@commerce/purchase-orders/dto/request/change-purchase-order-exchange-rate.dto';
import { ChangePurchaseOrderSupplierDto } from '@commerce/purchase-orders/dto/request/change-purchase-order-supplier.dto';
import { LeCreatePurchaseOrderDto } from '@commerce/purchase-orders/dto/request/le-create-purchase-order.dto';
import {
  AddPurchaseOrderDeliveryCostDto,
  SetDeliveryCostReceiptPayeeDto,
  UpdatePurchaseOrderDeliveryCostDto,
} from '@commerce/purchase-orders/dto/request/purchase-order-delivery-cost.dto';
import { PurchaseOrderItemDefaultsQueryDto } from '@commerce/purchase-orders/dto/request/purchase-order-item-defaults-query.dto';
import { ReceivePurchaseOrderDto } from '@commerce/purchase-orders/dto/request/receive-purchase-order.dto';
import { RejectPurchaseOrderDto } from '@commerce/purchase-orders/dto/request/reject-purchase-order.dto';
import { SendPurchaseOrderEmailDto } from '@commerce/purchase-orders/dto/request/send-purchase-order-email.dto';
import { SetPurchaseOrderConversionRateDto } from '@commerce/purchase-orders/dto/request/set-purchase-order-conversion-rate.dto';
import { SetPurchaseOrderItemControlsDto } from '@commerce/purchase-orders/dto/request/set-purchase-order-item-controls.dto';
import { SetPurchaseOrderSupplierContactDto } from '@commerce/purchase-orders/dto/request/set-purchase-order-supplier-contact.dto';
import { UpdatePurchaseOrderItemDto } from '@commerce/purchase-orders/dto/request/update-purchase-order-item.dto';
import { UpdatePurchaseOrderNotesDto } from '@commerce/purchase-orders/dto/request/update-purchase-order-notes.dto';
import { UpdatePurchaseOrderTaxDateDto } from '@commerce/purchase-orders/dto/request/update-purchase-order-tax-date.dto';
import type { CreatedPurchaseOrderItemResponseDto } from '@commerce/purchase-orders/dto/response/created-purchase-order-item-response.dto';
import type { LePurchaseOrderDetailResponseDto } from '@commerce/purchase-orders/dto/response/le-purchase-order-detail-response.dto';
import type { LePurchaseOrderTableResponseDto } from '@commerce/purchase-orders/dto/response/le-purchase-order-table-response.dto';
import type { PurchaseOrderCountsResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-counts-response.dto';
import type { PurchaseOrderDeliveryCostsResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-delivery-costs-response.dto';
import type { PurchaseOrderItemDefaultsResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-item-defaults-response.dto';
import type { PurchaseOrderItemTableResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-item-table-response.dto';
import type { PurchaseOrderProblemsResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-problems-response.dto';
import type { PurchaseOrderResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-response.dto';
import type { PurchaseOrderScheduleLineResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-schedule-line-response.dto';
import type { PurchaseOrderSupplyCostResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-supply-cost-response.dto';
import type { PurchaseOrderBillingSummaryResponseDto } from '@commerce/supplier-billing/dto/response/purchase-order-billing-summary-response.dto';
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
import { LE_GOODS_RECEIPTS } from '@vritti/commerce-permissions/goods-receipts';
import { LE_PURCHASE_ORDERS } from '@vritti/commerce-permissions/purchase-orders';
import type { FastifyReply } from 'fastify';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId } from '@/security/decorators';
import {
  ApiAddDeliveryCost,
  ApiAddItem,
  ApiApprove,
  ApiBackToDraft,
  ApiCancelPurchaseOrder,
  ApiCancelScheduleLine,
  ApiChangeExchangeRate,
  ApiChangeSupplier,
  ApiCompleteDelivery,
  ApiConfirmPurchaseOrder,
  ApiCreate,
  ApiDelete,
  ApiDownloadPdf,
  ApiFindById,
  ApiFindDeliveryCosts,
  ApiFindForTablePurchaseOrderBilling,
  ApiFindGoodsReceiptTable,
  ApiFindInboundDeliveryTable,
  ApiFindItemDefaults,
  ApiFindItemIds,
  ApiFindItemsTable,
  ApiFindProblems,
  ApiFindPurchaseOrderBillingSummary,
  ApiFindPurchaseOrderCounts,
  ApiFindScheduleLines,
  ApiFindSupplyCost,
  ApiGetTable,
  ApiReceive,
  ApiReject,
  ApiRemoveDeliveryCost,
  ApiRemoveItem,
  ApiRemoveScheduleLine,
  ApiSend,
  ApiSendEmail,
  ApiSetConversionRate,
  ApiSetDeliveryCostReceiptPayee,
  ApiSetItemControls,
  ApiSetSupplierContact,
  ApiUpdateDeliveryCost,
  ApiUpdateItem,
  ApiUpdateNotes,
  ApiUpdateTaxDate,
  ApiWorkOutDeliveryCostsAgain,
} from './docs/purchase-orders-gateway.docs';
import { LePurchaseOrdersGatewayService } from './services/purchase-orders-gateway.service';

@ApiTags('Commerce - Purchase Orders')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(LE_PURCHASE_ORDERS.featureCode)
@Controller('le/purchase-orders')
export class LePurchaseOrdersGatewayController {
  private readonly logger = new Logger(LePurchaseOrdersGatewayController.name);

  constructor(private readonly service: LePurchaseOrdersGatewayService) {}

  // Creates a purchase order at one of the legal entity's sites
  @Post()
  @RequirePermission(LE_PURCHASE_ORDERS.add)
  @HttpCode(HttpStatus.CREATED)
  @ApiCreate()
  create(@Body() dto: LeCreatePurchaseOrderDto): Promise<CreateResponseDto<PurchaseOrderResponseDto>> {
    this.logger.log('POST /commerce-api/le/purchase-orders');
    return this.service.create(dto);
  }

  // Adds a line to a purchase order
  @Post(':id/items')
  @RequirePermission(LE_PURCHASE_ORDERS.edit)
  @HttpCode(HttpStatus.CREATED)
  @ApiAddItem()
  addItem(
    @Param('id') id: string,
    @Body() dto: AddPurchaseOrderItemDto,
    @OrgId() orgId: string,
  ): Promise<CreateResponseDto<CreatedPurchaseOrderItemResponseDto>> {
    this.logger.log(`POST /commerce-api/le/purchase-orders/${id}/items`);
    return this.service.addItem(id, dto, orgId);
  }

  // Drafts a goods receipt of a confirmed purchase order's open lines through a delivery created behind it
  @Post(':id/receive')
  @RequirePermission(LE_GOODS_RECEIPTS.add)
  @HttpCode(HttpStatus.CREATED)
  @ApiReceive()
  receive(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ReceivePurchaseOrderDto,
  ): Promise<CreateResponseDto<CreatedGoodsReceiptResponseDto>> {
    this.logger.log(`POST /commerce-api/le/purchase-orders/${id}/receive`);
    return this.service.receive(id, dto);
  }

  // Adds a delivery cost to a purchase order
  @Post(':id/delivery-costs')
  @RequirePermission(LE_PURCHASE_ORDERS.edit)
  @HttpCode(HttpStatus.CREATED)
  @ApiAddDeliveryCost()
  addDeliveryCost(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: AddPurchaseOrderDeliveryCostDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/le/purchase-orders/${id}/delivery-costs`);
    return this.service.addDeliveryCost(id, dto);
  }
  // Updates a line of a purchase order
  @Patch(':id/items/:itemId')
  @RequirePermission(LE_PURCHASE_ORDERS.edit)
  @ApiUpdateItem()
  updateItem(
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Body() dto: UpdatePurchaseOrderItemDto,
    @OrgId() orgId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/purchase-orders/${id}/items/${itemId}`);
    return this.service.updateItem(id, itemId, dto, orgId);
  }

  // Changes how a line of a purchase order is delivered and invoiced
  @Patch(':id/items/:itemId/controls')
  @RequirePermission(LE_PURCHASE_ORDERS.edit)
  @ApiSetItemControls()
  setItemControls(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @Body() dto: SetPurchaseOrderItemControlsDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/purchase-orders/${id}/items/${itemId}/controls`);
    return this.service.setItemControls(id, itemId, dto);
  }

  // Updates a purchase order's notes
  @Patch(':id/notes')
  @RequirePermission(LE_PURCHASE_ORDERS.edit)
  @ApiUpdateNotes()
  updateNotes(@Param('id') id: string, @Body() dto: UpdatePurchaseOrderNotesDto): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/purchase-orders/${id}/notes`);
    return this.service.updateNotes(id, dto);
  }

  // Changes a delivery cost of a purchase order
  @Patch(':id/delivery-costs/:costId')
  @RequirePermission(LE_PURCHASE_ORDERS.edit)
  @ApiUpdateDeliveryCost()
  updateDeliveryCost(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('costId', new ParseUUIDPipe()) costId: string,
    @Body() dto: UpdatePurchaseOrderDeliveryCostDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/purchase-orders/${id}/delivery-costs/${costId}`);
    return this.service.updateDeliveryCost(id, costId, dto);
  }

  // Works a purchase order's delivery costs out again after what an item was missing was added
  @Post(':id/delivery-costs/work-out-again')
  @RequirePermission(LE_PURCHASE_ORDERS.edit)
  @HttpCode(HttpStatus.OK)
  @ApiWorkOutDeliveryCostsAgain()
  workOutDeliveryCostsAgain(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/le/purchase-orders/${id}/delivery-costs/work-out-again`);
    return this.service.workOutDeliveryCostsAgain(id);
  }

  // Names who is paid what a goods receipt took of a delivery cost
  @Patch(':id/delivery-cost-receipts/:receiptId/payee')
  @RequirePermission(LE_PURCHASE_ORDERS.edit)
  @ApiSetDeliveryCostReceiptPayee()
  setDeliveryCostReceiptPayee(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('receiptId', new ParseUUIDPipe()) receiptId: string,
    @Body() dto: SetDeliveryCostReceiptPayeeDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/purchase-orders/${id}/delivery-cost-receipts/${receiptId}/payee`);
    return this.service.setDeliveryCostReceiptPayee(id, receiptId, dto);
  }
  // Sets a purchase order's tax date and moves the lines that follow it
  @Patch(':id/tax-date')
  @RequirePermission(LE_PURCHASE_ORDERS.edit)
  @ApiUpdateTaxDate()
  updateTaxDate(@Param('id') id: string, @Body() dto: UpdatePurchaseOrderTaxDateDto): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/purchase-orders/${id}/tax-date`);
    return this.service.updateTaxDate(id, dto);
  }

  // Confirms a purchase order its supplier has accepted
  @Post(':id/confirm')
  @RequirePermission(LE_PURCHASE_ORDERS.send)
  @HttpCode(HttpStatus.OK)
  @ApiConfirmPurchaseOrder()
  confirm(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/le/purchase-orders/${id}/confirm`);
    return this.service.confirm(id);
  }

  // Cancels a purchase order nothing is received against
  @Post(':id/cancel')
  @RequirePermission(LE_PURCHASE_ORDERS.cancel)
  @HttpCode(HttpStatus.OK)
  @ApiCancelPurchaseOrder()
  cancel(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/le/purchase-orders/${id}/cancel`);
    return this.service.cancel(id);
  }

  // Moves a draft purchase order to another supplier
  @Patch(':id/supplier')
  @RequirePermission(LE_PURCHASE_ORDERS.edit)
  @ApiChangeSupplier()
  changeSupplier(@Param('id') id: string, @Body() dto: ChangePurchaseOrderSupplierDto): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/purchase-orders/${id}/supplier`);
    return this.service.changeSupplier(id, dto);
  }

  // Changes the exchange rate of a purchase order in another currency than the legal entity's
  @Patch(':id/exchange-rate')
  @RequirePermission(LE_PURCHASE_ORDERS.edit)
  @ApiChangeExchangeRate()
  changeExchangeRate(
    @Param('id') id: string,
    @Body() dto: ChangePurchaseOrderExchangeRateDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/purchase-orders/${id}/exchange-rate`);
    return this.service.changeExchangeRate(id, dto);
  }

  // Sets the rate from another of the supplier's currencies into the PO currency and converts its lines in it again
  @Patch(':id/conversion-rates')
  @RequirePermission(LE_PURCHASE_ORDERS.edit)
  @ApiSetConversionRate()
  setConversionRate(
    @Param('id') id: string,
    @Body() dto: SetPurchaseOrderConversionRateDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/purchase-orders/${id}/conversion-rates`);
    return this.service.setConversionRate(id, dto);
  }

  // Sets a draft purchase order's supplier contact from the supplier's contacts, emails, phones and addresses
  @Patch(':id/supplier-contact')
  @RequirePermission(LE_PURCHASE_ORDERS.edit)
  @ApiSetSupplierContact()
  setSupplierContact(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SetPurchaseOrderSupplierContactDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/purchase-orders/${id}/supplier-contact`);
    return this.service.setSupplierContact(id, dto);
  }

  // Sends a draft purchase order, for approval first when its supplier's enrollment asks for it, or an approved one
  @Post(':id/send')
  @RequirePermission(LE_PURCHASE_ORDERS.send)
  @HttpCode(HttpStatus.OK)
  @ApiSend()
  send(@Param('id', new ParseUUIDPipe()) id: string, @OrgId() orgId: string): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/le/purchase-orders/${id}/send`);
    return this.service.send(id, orgId);
  }

  // Approves a purchase order waiting for approval
  @Post(':id/approve')
  @RequirePermission(LE_PURCHASE_ORDERS.approve)
  @HttpCode(HttpStatus.OK)
  @ApiApprove()
  approve(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/le/purchase-orders/${id}/approve`);
    return this.service.approve(id);
  }

  // Rejects a purchase order waiting for approval back to draft with a reason
  @Post(':id/reject')
  @RequirePermission(LE_PURCHASE_ORDERS.approve)
  @HttpCode(HttpStatus.OK)
  @ApiReject()
  reject(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: RejectPurchaseOrderDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/le/purchase-orders/${id}/reject`);
    return this.service.reject(id, dto);
  }

  // Moves an approved purchase order back to draft so it can be changed
  @Post(':id/back-to-draft')
  @RequirePermission(LE_PURCHASE_ORDERS.approve)
  @HttpCode(HttpStatus.OK)
  @ApiBackToDraft()
  backToDraft(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/le/purchase-orders/${id}/back-to-draft`);
    return this.service.backToDraft(id);
  }

  // Cancels what a schedule line of a purchase order past its draft still has open
  @Post(':id/items/:itemId/schedule-lines/:scheduleLineId/cancel')
  @RequirePermission(LE_PURCHASE_ORDERS.cancel)
  @HttpCode(HttpStatus.OK)
  @ApiCancelScheduleLine()
  cancelScheduleLine(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @Param('scheduleLineId', new ParseUUIDPipe()) scheduleLineId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `POST /commerce-api/le/purchase-orders/${id}/items/${itemId}/schedule-lines/${scheduleLineId}/cancel`,
    );
    return this.service.cancelScheduleLine(id, itemId, scheduleLineId);
  }

  // Marks a purchase order delivery completed — no further receipts expected
  @Patch(':id/complete-delivery')
  @RequirePermission(LE_PURCHASE_ORDERS.complete)
  @ApiCompleteDelivery()
  completeDelivery(@Param('id') id: string): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/purchase-orders/${id}/complete-delivery`);
    return this.service.completeDelivery(id);
  }

  // Emails the purchase order with its PDF to the supplier
  @Post(':id/send-email')
  @RequirePermission(LE_PURCHASE_ORDERS.send)
  @HttpCode(HttpStatus.OK)
  @ApiSendEmail()
  sendEmail(
    @Param('id') id: string,
    @Body() dto: SendPurchaseOrderEmailDto,
    @OrgId() orgId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/le/purchase-orders/${id}/send-email`);
    return this.service.sendEmail(id, dto, orgId);
  }

  // Returns one purchase order with its site named, its approval history and what the user may do with its approval
  @Get(':id')
  @RequirePermission(LE_PURCHASE_ORDERS.view)
  @ApiFindById()
  findById(@Param('id') id: string, @OrgId() orgId: string): Promise<LePurchaseOrderDetailResponseDto> {
    this.logger.log(`GET /commerce-api/le/purchase-orders/${id}`);
    return this.service.findById(id, orgId);
  }

  // Returns the purchase orders of the legal entity's sites for the data table
  @Get('table')
  @RequirePermission(LE_PURCHASE_ORDERS.view)
  @ApiGetTable()
  getTable(@UserId() userId: string, @OrgId() orgId: string): Promise<LePurchaseOrderTableResponseDto> {
    this.logger.log('GET /commerce-api/le/purchase-orders/table');
    return this.service.findForTable(userId, orgId);
  }

  // Returns a purchase order's lines for the data table
  @Get(':id/items/table')
  @RequirePermission(LE_PURCHASE_ORDERS.view)
  @ApiFindItemsTable()
  findItemsTable(@Param('id') id: string, @UserId() userId: string): Promise<PurchaseOrderItemTableResponseDto> {
    this.logger.log(`GET /commerce-api/le/purchase-orders/${id}/items/table`);
    return this.service.findItemsTable(id, userId);
  }

  // Returns the goods receipts counted against a purchase order, for the data table
  @Get(':id/goods-receipts/table')
  @RequirePermission(LE_PURCHASE_ORDERS.view)
  @ApiFindGoodsReceiptTable()
  findGoodsReceiptTable(@Param('id') id: string, @UserId() userId: string): Promise<GoodsReceiptTableResponseDto> {
    this.logger.log(`GET /commerce-api/le/purchase-orders/${id}/goods-receipts/table`);
    return this.service.findGoodsReceiptTable(id, userId);
  }

  // Returns the inbound deliveries carrying a line of a purchase order, for the data table
  @Get(':id/inbound-deliveries/table')
  @RequirePermission(LE_PURCHASE_ORDERS.view)
  @ApiFindInboundDeliveryTable()
  findInboundDeliveryTable(
    @Param('id') id: string,
    @UserId() userId: string,
  ): Promise<InboundDeliveryTableResponseDto> {
    this.logger.log(`GET /commerce-api/le/purchase-orders/${id}/inbound-deliveries/table`);
    return this.service.findInboundDeliveryTable(id, userId);
  }

  // Returns the invoices with a line invoicing the purchase order for the data table
  @Get(':id/billing/table')
  @RequirePermission(LE_PURCHASE_ORDERS.billing.view)
  @ApiFindForTablePurchaseOrderBilling()
  getInvoicesTable(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
    @OrgId() orgId: string,
  ): Promise<SupplierBillingTableResponseDto> {
    this.logger.log(`GET /commerce-api/le/purchase-orders/${id}/billing/table`);
    return this.service.findInvoicesTable(id, userId, orgId);
  }

  // Streams the purchase order as a PDF
  @Get(':id/pdf')
  @RequirePermission(LE_PURCHASE_ORDERS.view)
  @ApiDownloadPdf()
  async downloadPdf(@Param('id') id: string, @OrgId() orgId: string, @Res() reply: FastifyReply): Promise<void> {
    this.logger.log(`GET /commerce-api/le/purchase-orders/${id}/pdf`);
    const { buffer, filename } = await this.service.downloadPdf(id, orgId);
    void reply
      .header('Content-Type', 'application/pdf')
      .header('Content-Disposition', `inline; filename="${filename}"`)
      .send(buffer);
  }

  // Returns a purchase order's delivery costs
  @Get(':id/delivery-costs')
  @RequirePermission(LE_PURCHASE_ORDERS.view)
  @ApiFindDeliveryCosts()
  findDeliveryCosts(@Param('id', new ParseUUIDPipe()) id: string): Promise<PurchaseOrderDeliveryCostsResponseDto> {
    this.logger.log(`GET /commerce-api/le/purchase-orders/${id}/delivery-costs`);
    return this.service.findDeliveryCosts(id);
  }
  // What a new line of an item starts with on a purchase order: the supplier's unit, price, scheme and delivery
  @Get(':id/items/defaults')
  @RequirePermission(LE_PURCHASE_ORDERS.edit)
  @ApiFindItemDefaults()
  findItemDefaults(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: PurchaseOrderItemDefaultsQueryDto,
  ): Promise<PurchaseOrderItemDefaultsResponseDto> {
    this.logger.log(`GET /commerce-api/le/purchase-orders/${id}/items/defaults`);
    return this.service.findItemDefaults(id, query);
  }

  // Returns the inventory items ordered on a purchase order
  @Get(':id/items/ids')
  @RequirePermission(LE_PURCHASE_ORDERS.view)
  @ApiFindItemIds()
  findItemIds(@Param('id') id: string): Promise<string[]> {
    this.logger.log(`GET /commerce-api/le/purchase-orders/${id}/items/ids`);
    return this.service.findItemIds(id);
  }

  // Returns the schedule lines of a purchase order line with the purchases they order for and how far each is filled
  @Get(':id/items/:itemId/schedule-lines')
  @RequirePermission(LE_PURCHASE_ORDERS.view)
  @ApiFindScheduleLines()
  findScheduleLines(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
  ): Promise<PurchaseOrderScheduleLineResponseDto[]> {
    this.logger.log(`GET /commerce-api/le/purchase-orders/${id}/items/${itemId}/schedule-lines`);
    return this.service.findScheduleLines(id, itemId);
  }

  // Returns the flags raised on a purchase order's receipts and the open holds on its invoice lines, grouped by order line
  @Get(':id/problems')
  @RequirePermission(LE_PURCHASE_ORDERS.view)
  @ApiFindProblems()
  findProblems(@Param('id', new ParseUUIDPipe()) id: string): Promise<PurchaseOrderProblemsResponseDto> {
    this.logger.log(`GET /commerce-api/le/purchase-orders/${id}/problems`);
    return this.service.findProblems(id);
  }

  // Returns what a purchase order's goods cost the site of ours that supplies them when no invoice follows
  @Get(':id/supply-cost')
  @RequirePermission(LE_PURCHASE_ORDERS.view)
  @ApiFindSupplyCost()
  findSupplyCost(
    @Param('id', new ParseUUIDPipe()) id: string,
    @OrgId() orgId: string,
  ): Promise<PurchaseOrderSupplyCostResponseDto> {
    this.logger.log(`GET /commerce-api/le/purchase-orders/${id}/supply-cost`);
    return this.service.findSupplyCost(id, orgId);
  }

  // Rolls the purchase order's invoices up into counts and the share of the due quantity invoiced
  @Get(':id/billing/summary')
  @RequirePermission(LE_PURCHASE_ORDERS.billing.view)
  @ApiFindPurchaseOrderBillingSummary()
  getInvoicesSummary(@Param('id', new ParseUUIDPipe()) id: string): Promise<PurchaseOrderBillingSummaryResponseDto> {
    this.logger.log(`GET /commerce-api/le/purchase-orders/${id}/billing/summary`);
    return this.service.findInvoicesSummary(id);
  }

  // Counts a purchase order's lines and the deliveries, receipts and invoices on them, one per tab of its detail page
  @Get(':id/counts')
  @RequirePermission(LE_PURCHASE_ORDERS.view)
  @ApiFindPurchaseOrderCounts()
  findCounts(@Param('id', new ParseUUIDPipe()) id: string): Promise<PurchaseOrderCountsResponseDto> {
    this.logger.log(`GET /commerce-api/le/purchase-orders/${id}/counts`);
    return this.service.findCounts(id);
  }

  // Deletes a draft purchase order
  @Delete(':id')
  @RequirePermission(LE_PURCHASE_ORDERS.delete)
  @ApiDelete()
  delete(@Param('id') id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/le/purchase-orders/${id}`);
    return this.service.delete(id);
  }

  // Removes a line from a purchase order
  @Delete(':id/items/:itemId')
  @RequirePermission(LE_PURCHASE_ORDERS.edit)
  @ApiRemoveItem()
  removeItem(
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @OrgId() orgId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/le/purchase-orders/${id}/items/${itemId}`);
    return this.service.removeItem(id, itemId, orgId);
  }
  // Removes a delivery cost from a purchase order
  @Delete(':id/delivery-costs/:costId')
  @RequirePermission(LE_PURCHASE_ORDERS.edit)
  @ApiRemoveDeliveryCost()
  removeDeliveryCost(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('costId', new ParseUUIDPipe()) costId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/le/purchase-orders/${id}/delivery-costs/${costId}`);
    return this.service.removeDeliveryCost(id, costId);
  }

  // Takes a schedule line off a draft purchase order
  @Delete(':id/items/:itemId/schedule-lines/:scheduleLineId')
  @RequirePermission(LE_PURCHASE_ORDERS.edit)
  @ApiRemoveScheduleLine()
  removeScheduleLine(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @Param('scheduleLineId', new ParseUUIDPipe()) scheduleLineId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/le/purchase-orders/${id}/items/${itemId}/schedule-lines/${scheduleLineId}`);
    return this.service.removeScheduleLine(id, itemId, scheduleLineId);
  }
}
