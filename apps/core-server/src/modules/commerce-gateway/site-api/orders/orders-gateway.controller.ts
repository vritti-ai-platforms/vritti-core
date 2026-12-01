import { AddOrderPackagingDto } from '@commerce/orders/dto/request/add-order-packaging.dto';
import { ChangeOrderAllocationDto } from '@commerce/orders/dto/request/change-order-allocation.dto';
import { CreateOrderDto } from '@commerce/orders/dto/request/create-order.dto';
import { CreateOrderShipmentDto } from '@commerce/orders/dto/request/create-order-shipment.dto';
import { HoldOrderDto } from '@commerce/orders/dto/request/hold-order.dto';
import { OrderShippingEstimatesQueryDto } from '@commerce/orders/dto/request/order-shipping-estimates-query.dto';
import { UpdateOrderShipmentStatusDto } from '@commerce/orders/dto/request/update-order-shipment-status.dto';
import { UpdateOrderStatusDto } from '@commerce/orders/dto/request/update-order-status.dto';
import { VerifyOrderAllocationDto } from '@commerce/orders/dto/request/verify-order-allocation.dto';
import type { OrderCountsResponseDto } from '@commerce/orders/dto/response/order-counts-response.dto';
import type {
  OrderPaymentRefundCheckResponseDto,
  OrderPaymentResponseDto,
} from '@commerce/orders/dto/response/order-payment-response.dto';
import type { OrderPickListResponseDto } from '@commerce/orders/dto/response/order-pick-list-response.dto';
import type { OrderDetailResponseDto, OrderResponseDto } from '@commerce/orders/dto/response/order-response.dto';
import type {
  OrderShipmentResponseDto,
  OrderShippingEstimatesResponseDto,
  OrderShippingResponseDto,
} from '@commerce/orders/dto/response/order-shipping-response.dto';
import type { OrderTableResponseDto } from '@commerce/orders/dto/response/order-table-response.dto';
import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { SITE_ORDERS } from '@vritti/commerce-permissions/orders';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { SiteId } from '@/security/decorators';
import { ApiFindOrderCounts } from './docs/orders-gateway.docs';
import { OrderShipmentsGatewayService } from './services/order-shipments-gateway.service';
import { OrdersGatewayService } from './services/orders-gateway.service';

@ApiTags('Commerce - Orders')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(SITE_ORDERS.featureCode)
@Controller('site/orders')
export class OrdersGatewayController {
  constructor(
    private readonly ordersGatewayService: OrdersGatewayService,
    private readonly orderShipmentsService: OrderShipmentsGatewayService,
  ) {}

  // Creates a new order
  @Post()
  @RequirePermission(SITE_ORDERS.add)
  @HttpCode(HttpStatus.CREATED)
  create(@Body() dto: CreateOrderDto): Promise<OrderResponseDto> {
    return this.ordersGatewayService.create(dto);
  }

  // Updates the status of an order
  @Post(':id/status')
  @RequirePermission(SITE_ORDERS.edit)
  @HttpCode(HttpStatus.OK)
  updateStatus(@Param('id') id: string, @Body() dto: UpdateOrderStatusDto): Promise<OrderResponseDto> {
    return this.ordersGatewayService.updateStatus(id, dto);
  }

  // Moves the order's shipment to its next shipment status; the order follows it
  @Post(':id/shipment-status')
  @RequirePermission(SITE_ORDERS.edit)
  @HttpCode(HttpStatus.OK)
  updateShipmentStatus(@Param('id') id: string, @Body() dto: UpdateOrderShipmentStatusDto): Promise<OrderResponseDto> {
    return this.ordersGatewayService.updateShipmentStatus(id, dto);
  }

  // Pauses an order that has not been handed over
  @Post(':id/hold')
  @RequirePermission(SITE_ORDERS.edit)
  @HttpCode(HttpStatus.OK)
  hold(@Param('id') id: string, @Body() dto: HoldOrderDto): Promise<OrderResponseDto> {
    return this.ordersGatewayService.hold(id, dto);
  }

  // Lifts the hold on an order
  @Post(':id/hold/release')
  @RequirePermission(SITE_ORDERS.edit)
  @HttpCode(HttpStatus.OK)
  releaseHold(@Param('id') id: string): Promise<OrderResponseDto> {
    return this.ordersGatewayService.releaseHold(id);
  }

  // Moves one pick of the order to other stock of the same item, before it is packed
  @Post(':id/allocations/:allocationId/change')
  @RequirePermission(SITE_ORDERS.edit)
  @HttpCode(HttpStatus.OK)
  changeAllocation(
    @Param('id') id: string,
    @Param('allocationId') allocationId: string,
    @Body() dto: ChangeOrderAllocationDto,
  ): Promise<OrderPickListResponseDto> {
    return this.ordersGatewayService.changeAllocation(id, allocationId, dto);
  }

  // Marks one pick of the order checked while packing: by the code scanned off the stock, or by naming the pick
  @Post(':id/allocations/verify')
  @RequirePermission(SITE_ORDERS.edit)
  @HttpCode(HttpStatus.OK)
  verifyAllocation(@Param('id') id: string, @Body() dto: VerifyOrderAllocationDto): Promise<OrderPickListResponseDto> {
    return this.ordersGatewayService.verifyAllocation(id, dto);
  }

  // Takes back the check of one pick of the order
  @Post(':id/allocations/:allocationId/unverify')
  @RequirePermission(SITE_ORDERS.edit)
  @HttpCode(HttpStatus.OK)
  unverifyAllocation(
    @Param('id') id: string,
    @Param('allocationId') allocationId: string,
  ): Promise<OrderPickListResponseDto> {
    return this.ordersGatewayService.unverifyAllocation(id, allocationId);
  }

  // Holds packaging material for the order while it is packed
  @Post(':id/packaging')
  @RequirePermission(SITE_ORDERS.edit)
  @HttpCode(HttpStatus.OK)
  addPackaging(@Param('id') id: string, @Body() dto: AddOrderPackagingDto): Promise<OrderPickListResponseDto> {
    return this.ordersGatewayService.addPackaging(id, dto);
  }

  // Gives up packaging material held for the order
  @Post(':id/packaging/:allocationId/remove')
  @RequirePermission(SITE_ORDERS.edit)
  @HttpCode(HttpStatus.OK)
  removePackaging(
    @Param('id') id: string,
    @Param('allocationId') allocationId: string,
  ): Promise<OrderPickListResponseDto> {
    return this.ordersGatewayService.removePackaging(id, allocationId);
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

  // Books the order's parcel with one of the site's couriers; a refusal comes back as a shipment with its reason
  @Post(':id/shipments')
  @RequirePermission(SITE_ORDERS.edit)
  @HttpCode(HttpStatus.CREATED)
  createShipment(
    @Param('id') id: string,
    @SiteId() siteId: string,
    @Body() dto: CreateOrderShipmentDto,
  ): Promise<OrderShipmentResponseDto> {
    return this.orderShipmentsService.createShipment(id, siteId, dto);
  }

  // Cancels the order's parcel at its courier before pickup
  @Post(':id/shipments/:shipmentId/cancel')
  @RequirePermission(SITE_ORDERS.edit)
  @HttpCode(HttpStatus.OK)
  cancelShipment(@Param('id') id: string, @Param('shipmentId') shipmentId: string): Promise<OrderShipmentResponseDto> {
    return this.orderShipmentsService.cancelShipment(id, shipmentId);
  }

  // What each of the site's couriers would charge to carry the order at the given weight
  @Get(':id/shipping/estimates')
  @RequirePermission(SITE_ORDERS.view)
  getShippingEstimates(
    @Param('id') id: string,
    @SiteId() siteId: string,
    @Query() query: OrderShippingEstimatesQueryDto,
  ): Promise<OrderShippingEstimatesResponseDto> {
    return this.orderShipmentsService.getShippingEstimates(id, siteId, query.weightGrams);
  }

  // The site's couriers, its pickup address and the order's shipments, for booking a courier
  @Get(':id/shipping')
  @RequirePermission(SITE_ORDERS.view)
  getShipping(@Param('id') id: string, @SiteId() siteId: string): Promise<OrderShippingResponseDto> {
    return this.orderShipmentsService.getShipping(id, siteId);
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

  // What to pick for the order and where each item is stored
  @Get(':id/pick-list')
  @RequirePermission(SITE_ORDERS.view)
  getPickList(@Param('id') id: string): Promise<OrderPickListResponseDto> {
    return this.ordersGatewayService.getPickList(id);
  }

  // Lists the payments of the order's checkout: the one the order uses, and any second payment to refund
  @Get(':id/payments')
  @RequirePermission(SITE_ORDERS.payments.view)
  listPayments(@Param('id') id: string): Promise<OrderPaymentResponseDto[]> {
    return this.ordersGatewayService.listPayments(id);
  }
}
