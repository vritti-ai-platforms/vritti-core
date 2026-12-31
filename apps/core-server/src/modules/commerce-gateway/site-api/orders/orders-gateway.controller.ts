import { AddOrderItemsDto } from '@commerce/orders/dto/request/add-order-items.dto';
import { CreateOrderDto } from '@commerce/orders/dto/request/create-order.dto';
import { HoldOrderDto } from '@commerce/orders/dto/request/hold-order.dto';
import { OrderManualPaymentDto } from '@commerce/orders/dto/request/order-manual-payment.dto';
import { SetOrderPaymentStatusDto } from '@commerce/orders/dto/request/set-order-payment-status.dto';
import { UpdateOrderChargesDto } from '@commerce/orders/dto/request/update-order-charges.dto';
import { UpdateOrderItemDto } from '@commerce/orders/dto/request/update-order-item.dto';
import { UpdateOrderStatusDto } from '@commerce/orders/dto/request/update-order-status.dto';
import type { CreatedOrderItemResponseDto } from '@commerce/orders/dto/response/created-order-item-response.dto';
import type { CreatedOrderResponseDto } from '@commerce/orders/dto/response/created-order-response.dto';
import type { OrderCountsResponseDto } from '@commerce/orders/dto/response/order-counts-response.dto';
import type {
  CreatedOrderManualPaymentResponseDto,
  OrderManualPaymentResponseDto,
} from '@commerce/orders/dto/response/order-manual-payment-response.dto';
import type { OrderOutboundDeliveryResponseDto } from '@commerce/orders/dto/response/order-outbound-delivery-response.dto';
import type {
  OrderPaymentRefundCheckResponseDto,
  OrderPaymentResponseDto,
} from '@commerce/orders/dto/response/order-payment-response.dto';
import type { OrderDetailResponseDto, OrderResponseDto } from '@commerce/orders/dto/response/order-response.dto';
import type { OrderTableResponseDto } from '@commerce/orders/dto/response/order-table-response.dto';
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Logger, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { SITE_ORDERS } from '@vritti/commerce-permissions/orders';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import {
  ApiAddOrderItems,
  ApiCreateOrder,
  ApiCreateOrderManualPayment,
  ApiDeleteOrderManualPayment,
  ApiFindOrderCounts,
  ApiListOrderManualPayments,
  ApiRemoveOrderItem,
  ApiSetOrderPaymentStatus,
  ApiUpdateOrderCharges,
  ApiUpdateOrderItem,
  ApiUpdateOrderManualPayment,
} from './docs/orders-gateway.docs';
import { OrdersGatewayService } from './services/orders-gateway.service';

@ApiTags('Commerce - Orders')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(SITE_ORDERS.featureCode)
@Controller('site/orders')
export class OrdersGatewayController {
  private readonly logger = new Logger(OrdersGatewayController.name);

  constructor(private readonly ordersGatewayService: OrdersGatewayService) {}

  // Opens an order staff take for a customer, with no items yet
  @Post()
  @RequirePermission(SITE_ORDERS.add)
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateOrder()
  create(@Body() dto: CreateOrderDto): Promise<CreateResponseDto<CreatedOrderResponseDto>> {
    this.logger.log('POST /commerce-api/site/orders');
    return this.ordersGatewayService.create(dto);
  }

  // Adds inventory items the site carries to an order staff placed, all of them or none
  @Post(':id/items')
  @RequirePermission(SITE_ORDERS.edit)
  @HttpCode(HttpStatus.CREATED)
  @ApiAddOrderItems()
  addItems(
    @Param('id') id: string,
    @Body() dto: AddOrderItemsDto,
  ): Promise<CreateResponseDto<CreatedOrderItemResponseDto[]>> {
    this.logger.log(`POST /commerce-api/site/orders/${id}/items`);
    return this.ordersGatewayService.addItems(id, dto);
  }

  // Records a payment staff took for the order outside any gateway
  @Post(':id/manual-payments')
  @RequirePermission(SITE_ORDERS.payments.add)
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateOrderManualPayment()
  createManualPayment(
    @Param('id') id: string,
    @Body() dto: OrderManualPaymentDto,
    @UserId() userId: string,
  ): Promise<CreateResponseDto<CreatedOrderManualPaymentResponseDto>> {
    this.logger.log(`POST /commerce-api/site/orders/${id}/manual-payments`);
    return this.ordersGatewayService.createManualPayment(id, dto, userId);
  }

  // Cancels the order, calling off its deliveries still at the site, or takes back what its customer returns
  @Post(':id/status')
  @RequirePermission(SITE_ORDERS.cancel)
  @HttpCode(HttpStatus.OK)
  updateStatus(@Param('id') id: string, @Body() dto: UpdateOrderStatusDto): Promise<OrderResponseDto> {
    this.logger.log(`POST /commerce-api/site/orders/${id}/status`);
    return this.ordersGatewayService.updateStatus(id, dto);
  }

  // Sets the delivery charge and discount of an order staff placed
  @Patch(':id/charges')
  @RequirePermission(SITE_ORDERS.edit)
  @ApiUpdateOrderCharges()
  updateCharges(@Param('id') id: string, @Body() dto: UpdateOrderChargesDto): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/site/orders/${id}/charges`);
    return this.ordersGatewayService.updateCharges(id, dto);
  }

  // Changes the quantity, price and tax rate of one line of an order staff placed
  @Patch(':id/items/:itemId')
  @RequirePermission(SITE_ORDERS.edit)
  @ApiUpdateOrderItem()
  updateItem(
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Body() dto: UpdateOrderItemDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/site/orders/${id}/items/${itemId}`);
    return this.ordersGatewayService.updateItem(id, itemId, dto);
  }

  // Changes a payment recorded against the order
  @Patch(':id/manual-payments/:paymentId')
  @RequirePermission(SITE_ORDERS.payments.edit)
  @ApiUpdateOrderManualPayment()
  updateManualPayment(
    @Param('id') id: string,
    @Param('paymentId') paymentId: string,
    @Body() dto: OrderManualPaymentDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/site/orders/${id}/manual-payments/${paymentId}`);
    return this.ordersGatewayService.updateManualPayment(id, paymentId, dto);
  }

  // Sets where the order's money stands, as staff say
  @Post(':id/payment-status')
  @RequirePermission(SITE_ORDERS.payments.edit)
  @HttpCode(HttpStatus.OK)
  @ApiSetOrderPaymentStatus()
  setPaymentStatus(@Param('id') id: string, @Body() dto: SetOrderPaymentStatusDto): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/site/orders/${id}/payment-status`);
    return this.ordersGatewayService.setPaymentStatus(id, dto);
  }

  // Pauses an order that has not been handed over
  @Post(':id/hold')
  @RequirePermission(SITE_ORDERS.hold)
  @HttpCode(HttpStatus.OK)
  hold(@Param('id') id: string, @Body() dto: HoldOrderDto): Promise<OrderResponseDto> {
    return this.ordersGatewayService.hold(id, dto);
  }

  // Lifts the hold on an order
  @Post(':id/hold/release')
  @RequirePermission(SITE_ORDERS.hold)
  @HttpCode(HttpStatus.OK)
  releaseHold(@Param('id') id: string): Promise<OrderResponseDto> {
    return this.ordersGatewayService.releaseHold(id);
  }

  // Retries the refund of a payment no order uses, after the gateway refused it
  @Post(':id/payments/:paymentIntentId/refund')
  @RequirePermission(SITE_ORDERS.payments.refund)
  @HttpCode(HttpStatus.OK)
  refundPayment(
    @Param('id') id: string,
    @Param('paymentIntentId') paymentIntentId: string,
  ): Promise<SuccessResponseDto> {
    return this.ordersGatewayService.refundPayment(id, paymentIntentId);
  }

  // Asks the gateway where a pending refund stands and records the answer
  @Post(':id/payments/:paymentIntentId/refund/check')
  @RequirePermission(SITE_ORDERS.payments.view)
  @HttpCode(HttpStatus.OK)
  checkRefund(
    @Param('id') id: string,
    @Param('paymentIntentId') paymentIntentId: string,
  ): Promise<OrderPaymentRefundCheckResponseDto> {
    return this.ordersGatewayService.checkRefund(id, paymentIntentId);
  }

  // Returns a single order by ID with items
  @Get(':id')
  @RequirePermission(SITE_ORDERS.view)
  findById(@Param('id') id: string): Promise<OrderDetailResponseDto> {
    return this.ordersGatewayService.findById(id);
  }

  // Returns paginated orders for the data table with server-stored state
  @Get('table')
  @RequirePermission(SITE_ORDERS.view)
  getOrderTable(@UserId() userId: string): Promise<OrderTableResponseDto> {
    return this.ordersGatewayService.findForTable(userId);
  }

  // Counts an order's items and payments, one per tab of its detail page
  @Get(':id/counts')
  @RequirePermission(SITE_ORDERS.view)
  @ApiFindOrderCounts()
  findCounts(@Param('id') id: string): Promise<OrderCountsResponseDto> {
    return this.ordersGatewayService.findCounts(id);
  }

  // Lists the deliveries the order left in, with the customer invoice each was billed on
  @Get(':id/deliveries')
  @RequirePermission(SITE_ORDERS.view)
  listDeliveries(@Param('id') id: string): Promise<OrderOutboundDeliveryResponseDto[]> {
    this.logger.log(`GET /commerce-api/site/orders/${id}/deliveries`);
    return this.ordersGatewayService.listDeliveries(id);
  }

  // Lists the payments of the order's checkout: the one the order uses, and any second payment to refund
  @Get(':id/payments')
  @RequirePermission(SITE_ORDERS.payments.view)
  listPayments(@Param('id') id: string): Promise<OrderPaymentResponseDto[]> {
    return this.ordersGatewayService.listPayments(id);
  }

  // Lists the payments staff recorded against the order by hand
  @Get(':id/manual-payments')
  @RequirePermission(SITE_ORDERS.payments.view)
  @ApiListOrderManualPayments()
  listManualPayments(@Param('id') id: string): Promise<OrderManualPaymentResponseDto[]> {
    this.logger.log(`GET /commerce-api/site/orders/${id}/manual-payments`);
    return this.ordersGatewayService.listManualPayments(id);
  }

  // Removes one line of an order staff placed
  @Delete(':id/items/:itemId')
  @RequirePermission(SITE_ORDERS.edit)
  @ApiRemoveOrderItem()
  removeItem(@Param('id') id: string, @Param('itemId') itemId: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/site/orders/${id}/items/${itemId}`);
    return this.ordersGatewayService.removeItem(id, itemId);
  }

  // Deletes a payment recorded against the order
  @Delete(':id/manual-payments/:paymentId')
  @RequirePermission(SITE_ORDERS.payments.delete)
  @ApiDeleteOrderManualPayment()
  deleteManualPayment(@Param('id') id: string, @Param('paymentId') paymentId: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/site/orders/${id}/manual-payments/${paymentId}`);
    return this.ordersGatewayService.deleteManualPayment(id, paymentId);
  }
}
