import { AddOrderItemsDto } from '@commerce/orders/dto/request/add-order-items.dto';
import { AddOrderPackageMaterialDto } from '@commerce/orders/dto/request/add-order-package-material.dto';
import { AddOrderPackageMaterialsDto } from '@commerce/orders/dto/request/add-order-package-materials.dto';
import { AddOrderPackagingDto } from '@commerce/orders/dto/request/add-order-packaging.dto';
import { ChangeOrderAllocationDto } from '@commerce/orders/dto/request/change-order-allocation.dto';
import { CreateOrderDto } from '@commerce/orders/dto/request/create-order.dto';
import { CreateOrderPackageDto } from '@commerce/orders/dto/request/create-order-package.dto';
import {
  type CreateProviderOrderShipmentDto,
  ORDER_SHIPMENT_DTOS,
} from '@commerce/orders/dto/request/create-provider-order-shipment.dto';
import { HoldOrderDto } from '@commerce/orders/dto/request/hold-order.dto';
import { MoveOrderPackageDto } from '@commerce/orders/dto/request/move-order-package.dto';
import { OrderManualPaymentDto } from '@commerce/orders/dto/request/order-manual-payment.dto';
import { PrintOrderLabelsDto } from '@commerce/orders/dto/request/print-order-labels.dto';
import { RestockQueryDto } from '@commerce/orders/dto/request/restock-query.dto';
import { ReverseOrderDeliveryDto } from '@commerce/orders/dto/request/reverse-order-delivery.dto';
import { SealOrderPackageDto } from '@commerce/orders/dto/request/seal-order-package.dto';
import { SetOrderPaymentStatusDto } from '@commerce/orders/dto/request/set-order-payment-status.dto';
import { SetOrderTransportDocumentDto } from '@commerce/orders/dto/request/set-order-transport-document.dto';
import { UndoOrderPackingDto } from '@commerce/orders/dto/request/undo-order-packing.dto';
import { UndoOrderPickListDto } from '@commerce/orders/dto/request/undo-order-pick-list.dto';
import { UpdateOrderChargesDto } from '@commerce/orders/dto/request/update-order-charges.dto';
import { UpdateOrderItemDto } from '@commerce/orders/dto/request/update-order-item.dto';
import { UpdateOrderPackageMaterialDto } from '@commerce/orders/dto/request/update-order-package-material.dto';
import { UpdateOrderShipmentStatusDto } from '@commerce/orders/dto/request/update-order-shipment-status.dto';
import { UpdateOrderStatusDto } from '@commerce/orders/dto/request/update-order-status.dto';
import { VerifyOrderAllocationDto } from '@commerce/orders/dto/request/verify-order-allocation.dto';
import type { CreatedOrderItemResponseDto } from '@commerce/orders/dto/response/created-order-item-response.dto';
import type { CreatedOrderPackageMaterialResponseDto } from '@commerce/orders/dto/response/created-order-package-material-response.dto';
import type { CreatedOrderPackageResponseDto } from '@commerce/orders/dto/response/created-order-package-response.dto';
import type { CreatedOrderResponseDto } from '@commerce/orders/dto/response/created-order-response.dto';
import type { OrderCountsResponseDto } from '@commerce/orders/dto/response/order-counts-response.dto';
import type { OrderDeliveryResponseDto } from '@commerce/orders/dto/response/order-delivery-response.dto';
import type {
  CreatedOrderManualPaymentResponseDto,
  OrderManualPaymentResponseDto,
} from '@commerce/orders/dto/response/order-manual-payment-response.dto';
import type { OrderNotPackedTableResponseDto } from '@commerce/orders/dto/response/order-not-packed-table-response.dto';
import type {
  OrderPaymentRefundCheckResponseDto,
  OrderPaymentResponseDto,
} from '@commerce/orders/dto/response/order-payment-response.dto';
import type { OrderPickListResponseDto } from '@commerce/orders/dto/response/order-pick-list-response.dto';
import type { OrderDetailResponseDto, OrderResponseDto } from '@commerce/orders/dto/response/order-response.dto';
import type {
  OrderShipmentLabelsResponseDto,
  OrderShipmentTrackingResponseDto,
} from '@commerce/orders/dto/response/order-shipment-tracking-response.dto';
import type {
  OrderShipmentResponseDto,
  OrderShippingEstimatesResponseDto,
  OrderShippingResponseDto,
} from '@commerce/orders/dto/response/order-shipping-response.dto';
import type { OrderTableResponseDto } from '@commerce/orders/dto/response/order-table-response.dto';
import type { OrderTransportDocumentResponseDto } from '@commerce/orders/dto/response/order-transport-document-response.dto';
import type { PackageMaterialCandidateTableResponseDto } from '@commerce/orders/dto/response/package-material-candidate-table-response.dto';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { SITE_ORDERS } from '@vritti/commerce-permissions/orders';
import type { FastifyReply } from 'fastify';
import { DiscriminatedParamBody } from '@/common/decorators/discriminated-param-body.decorator';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { SiteId } from '@/security/decorators';
import {
  ApiAddOrderItems,
  ApiAddOrderPackageMaterial,
  ApiAddOrderPackageMaterials,
  ApiCreateOrder,
  ApiCreateOrderManualPayment,
  ApiCreateOrderPackage,
  ApiCreateShipment,
  ApiDeleteOrderManualPayment,
  ApiDeleteOrderPackage,
  ApiFindOrderCounts,
  ApiGetOrderLabelsFile,
  ApiGetOrderNotPackedTable,
  ApiGetPackageMaterialCandidatesTable,
  ApiGetShipmentLabelFile,
  ApiGetShipmentLabels,
  ApiGetShipmentTracking,
  ApiListOrderManualPayments,
  ApiMoveOrderPackage,
  ApiRemoveOrderItem,
  ApiRemoveOrderPackageMaterial,
  ApiReopenOrderPackage,
  ApiSealOrderPackage,
  ApiSetOrderPaymentStatus,
  ApiUndoOrderPacking,
  ApiUndoOrderPickList,
  ApiUnpackOrderPackageItem,
  ApiUpdateOrderCharges,
  ApiUpdateOrderItem,
  ApiUpdateOrderManualPayment,
  ApiUpdateOrderPackageMaterial,
} from './docs/orders-gateway.docs';
import { OrderShipmentsGatewayService } from './services/order-shipments-gateway.service';
import { OrdersGatewayService } from './services/orders-gateway.service';

@ApiTags('Commerce - Orders')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(SITE_ORDERS.featureCode)
@Controller('site/orders')
export class OrdersGatewayController {
  private readonly logger = new Logger(OrdersGatewayController.name);

  constructor(
    private readonly ordersGatewayService: OrdersGatewayService,
    private readonly orderShipmentsService: OrderShipmentsGatewayService,
  ) {}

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

  // Opens a package for the order, from a packaging type or empty
  @Post(':id/packages')
  @RequirePermission(SITE_ORDERS.packages.add)
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateOrderPackage()
  createPackage(
    @Param('id') id: string,
    @Body() dto: CreateOrderPackageDto,
  ): Promise<CreateResponseDto<CreatedOrderPackageResponseDto>> {
    this.logger.log(`POST /commerce-api/site/orders/${id}/packages`);
    return this.ordersGatewayService.createPackage(id, dto);
  }

  // Holds packaging material for a package of the order
  @Post(':id/packages/:packageId/materials')
  @RequirePermission(SITE_ORDERS.packages.add)
  @HttpCode(HttpStatus.CREATED)
  @ApiAddOrderPackageMaterial()
  addPackageMaterial(
    @Param('id') id: string,
    @Param('packageId') packageId: string,
    @Body() dto: AddOrderPackageMaterialDto,
  ): Promise<CreateResponseDto<CreatedOrderPackageMaterialResponseDto>> {
    this.logger.log(`POST /commerce-api/site/orders/${id}/packages/${packageId}/materials`);
    return this.ordersGatewayService.addPackageMaterial(id, packageId, dto);
  }

  // Puts several packaging materials into a package of the order in one go
  @Post(':id/packages/:packageId/materials/bulk')
  @RequirePermission(SITE_ORDERS.packages.add)
  @HttpCode(HttpStatus.OK)
  @ApiAddOrderPackageMaterials()
  addPackageMaterials(
    @Param('id') id: string,
    @Param('packageId') packageId: string,
    @Body() dto: AddOrderPackageMaterialsDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/site/orders/${id}/packages/${packageId}/materials/bulk`);
    return this.ordersGatewayService.addPackageMaterials(id, packageId, dto);
  }

  // Updates the status of an order
  @Post(':id/status')
  @RequirePermission(SITE_ORDERS.edit)
  @HttpCode(HttpStatus.OK)
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateOrderStatusDto,
    @SiteId() siteId: string,
  ): Promise<OrderResponseDto> {
    return this.ordersGatewayService.updateStatus(id, dto, siteId);
  }

  // Moves the order's shipment to its next shipment status; the order follows it
  @Post(':id/shipment-status')
  @RequirePermission(SITE_ORDERS.edit)
  @HttpCode(HttpStatus.OK)
  updateShipmentStatus(
    @Param('id') id: string,
    @Body() dto: UpdateOrderShipmentStatusDto,
    @SiteId() siteId: string,
  ): Promise<OrderResponseDto> {
    return this.ordersGatewayService.updateShipmentStatus(id, dto, siteId);
  }

  // Records the transport document a B2B order's next delivery travels with
  @Put(':id/transport-document')
  @RequirePermission(SITE_ORDERS.edit)
  setTransportDocument(
    @Param('id') id: string,
    @Body() dto: SetOrderTransportDocumentDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PUT /commerce-api/site/orders/${id}/transport-document`);
    return this.ordersGatewayService.setTransportDocument(id, dto);
  }

  // Takes a delivery to another of our sites back after it left, while that site has not started receiving it
  @Post(':id/deliveries/:deliveryId/reverse')
  @RequirePermission(SITE_ORDERS.edit)
  @HttpCode(HttpStatus.OK)
  reverseDelivery(
    @Param('id') id: string,
    @Param('deliveryId') deliveryId: string,
    @Body() dto: ReverseOrderDeliveryDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/site/orders/${id}/deliveries/${deliveryId}/reverse`);
    return this.ordersGatewayService.reverseDelivery(id, deliveryId, dto);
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

  // Changes how much of a material a package of the order uses
  @Patch(':id/packages/:packageId/materials/:materialId')
  @RequirePermission(SITE_ORDERS.packages.edit)
  @ApiUpdateOrderPackageMaterial()
  updatePackageMaterial(
    @Param('id') id: string,
    @Param('packageId') packageId: string,
    @Param('materialId') materialId: string,
    @Body() dto: UpdateOrderPackageMaterialDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/site/orders/${id}/packages/${packageId}/materials/${materialId}`);
    return this.ordersGatewayService.updatePackageMaterial(id, packageId, materialId, dto);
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

  // Takes the order back to unfulfilled, deleting its packages and freeing the stock set aside for it
  @Post(':id/undo/pick-list')
  @RequirePermission(SITE_ORDERS.undoPickList)
  @HttpCode(HttpStatus.OK)
  @ApiUndoOrderPickList()
  undoPickList(@Param('id') id: string, @Body() dto: UndoOrderPickListDto): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/site/orders/${id}/undo/pick-list`);
    return this.ordersGatewayService.undoPickList(id, dto);
  }

  // Reopens the packing of an order before pickup, keeping its packed stock in the shipping area or moving it to storage
  @Post(':id/undo/packing')
  @RequirePermission(SITE_ORDERS.undoPacking)
  @HttpCode(HttpStatus.OK)
  @ApiUndoOrderPacking()
  undoPacking(@Param('id') id: string, @Body() dto: UndoOrderPackingDto): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/site/orders/${id}/undo/packing`);
    return this.ordersGatewayService.undoPacking(id, dto);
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

  // Seals a package of the order at its weight and size
  @Post(':id/packages/:packageId/seal')
  @RequirePermission(SITE_ORDERS.packages.edit)
  @HttpCode(HttpStatus.OK)
  @ApiSealOrderPackage()
  sealPackage(
    @Param('id') id: string,
    @Param('packageId') packageId: string,
    @Body() dto: SealOrderPackageDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/site/orders/${id}/packages/${packageId}/seal`);
    return this.ordersGatewayService.sealPackage(id, packageId, dto);
  }

  // Opens a sealed package of the order again
  @Post(':id/packages/:packageId/reopen')
  @RequirePermission(SITE_ORDERS.packages.edit)
  @HttpCode(HttpStatus.OK)
  @ApiReopenOrderPackage()
  reopenPackage(@Param('id') id: string, @Param('packageId') packageId: string): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/site/orders/${id}/packages/${packageId}/reopen`);
    return this.ordersGatewayService.reopenPackage(id, packageId);
  }

  // Moves a packed package of the order, and its stock, to another shipping location before pickup
  @Post(':id/packages/:packageId/move')
  @RequirePermission(SITE_ORDERS.packages.edit)
  @HttpCode(HttpStatus.OK)
  @ApiMoveOrderPackage()
  movePackage(
    @Param('id') id: string,
    @Param('packageId') packageId: string,
    @Body() dto: MoveOrderPackageDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/site/orders/${id}/packages/${packageId}/move`);
    return this.ordersGatewayService.movePackage(id, packageId, dto);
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

  // Books the order's sealed packages with the courier named in the path, the body checked against that courier's DTO
  @Post(':id/shipments/:provider')
  @RequirePermission(SITE_ORDERS.edit)
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateShipment()
  createShipment(
    @Param('id') id: string,
    @SiteId() siteId: string,
    @DiscriminatedParamBody('provider', ORDER_SHIPMENT_DTOS) dto: CreateProviderOrderShipmentDto,
  ): Promise<OrderShipmentResponseDto> {
    this.logger.log(`POST /commerce-api/site/orders/${id}/shipments/${dto.provider}`);
    return this.orderShipmentsService.createShipment(id, siteId, dto);
  }

  // Cancels the order's parcel at its courier before pickup
  @Post(':id/shipments/:shipmentId/cancel')
  @RequirePermission(SITE_ORDERS.cancelPickup)
  @HttpCode(HttpStatus.OK)
  cancelShipment(@Param('id') id: string, @Param('shipmentId') shipmentId: string): Promise<OrderShipmentResponseDto> {
    return this.orderShipmentsService.cancelShipment(id, shipmentId);
  }

  // What each of the site's couriers would charge to carry the order's sealed packages
  @Get(':id/shipping/estimates')
  @RequirePermission(SITE_ORDERS.view)
  getShippingEstimates(@Param('id') id: string, @SiteId() siteId: string): Promise<OrderShippingEstimatesResponseDto> {
    return this.orderShipmentsService.getShippingEstimates(id, siteId);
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

  // Returns one page of the packaging materials that can go into a package of the order
  @Get(':id/packages/:packageId/materials/candidates/table')
  @RequirePermission(SITE_ORDERS.packages.view)
  @ApiGetPackageMaterialCandidatesTable()
  getPackageMaterialCandidatesTable(
    @Param('id') id: string,
    @Param('packageId') packageId: string,
    @UserId() userId: string,
  ): Promise<PackageMaterialCandidateTableResponseDto> {
    this.logger.log(`GET /commerce-api/site/orders/${id}/packages/${packageId}/materials/candidates/table`);
    return this.ordersGatewayService.findPackageMaterialCandidatesTable(id, packageId, userId);
  }

  // Returns one page of the order's picks that still have units to pack
  @Get(':id/not-packed/table')
  @RequirePermission(SITE_ORDERS.view)
  @ApiGetOrderNotPackedTable()
  getNotPackedTable(@Param('id') id: string, @UserId() userId: string): Promise<OrderNotPackedTableResponseDto> {
    this.logger.log(`GET /commerce-api/site/orders/${id}/not-packed/table`);
    return this.ordersGatewayService.findNotPackedTable(id, userId);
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

  // The transport document a B2B order's next delivery travels with and whether its rule asks for one; null where none
  // applies
  @Get(':id/transport-document')
  @RequirePermission(SITE_ORDERS.view)
  findTransportDocument(@Param('id') id: string): Promise<OrderTransportDocumentResponseDto | null> {
    this.logger.log(`GET /commerce-api/site/orders/${id}/transport-document`);
    return this.ordersGatewayService.findTransportDocument(id);
  }

  // Lists the deliveries the order left in, with the customer invoice each was billed on
  @Get(':id/deliveries')
  @RequirePermission(SITE_ORDERS.view)
  listDeliveries(@Param('id') id: string): Promise<OrderDeliveryResponseDto[]> {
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

  // Asks the courier where each package of the order's shipment stands
  @Get(':id/shipments/:shipmentId/tracking')
  @RequirePermission(SITE_ORDERS.view)
  @ApiGetShipmentTracking()
  getShipmentTracking(
    @Param('id') id: string,
    @Param('shipmentId') shipmentId: string,
  ): Promise<OrderShipmentTrackingResponseDto> {
    this.logger.log(`GET /commerce-api/site/orders/${id}/shipments/${shipmentId}/tracking`);
    return this.orderShipmentsService.getShipmentTracking(id, shipmentId);
  }

  // Returns the printable label of each package of the order's shipment
  @Get(':id/shipments/:shipmentId/labels')
  @RequirePermission(SITE_ORDERS.view)
  @ApiGetShipmentLabels()
  getShipmentLabels(
    @Param('id') id: string,
    @Param('shipmentId') shipmentId: string,
  ): Promise<OrderShipmentLabelsResponseDto> {
    this.logger.log(`GET /commerce-api/site/orders/${id}/shipments/${shipmentId}/labels`);
    return this.orderShipmentsService.getShipmentLabels(id, shipmentId);
  }

  // Returns one package's label as a PDF, read from the courier
  @Get(':id/shipments/:shipmentId/labels/:sequence/file')
  @RequirePermission(SITE_ORDERS.view)
  @ApiGetShipmentLabelFile()
  async getShipmentLabelFile(
    @Param('id') id: string,
    @Param('shipmentId') shipmentId: string,
    @Param('sequence', ParseIntPipe) sequence: number,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    this.logger.log(`GET /commerce-api/site/orders/${id}/shipments/${shipmentId}/labels/${sequence}/file`);
    const { buffer, filename } = await this.orderShipmentsService.getShipmentLabelFile(id, shipmentId, sequence);
    void reply
      .header('Content-Type', 'application/pdf')
      .header('Content-Disposition', `inline; filename="${filename}"`)
      .send(buffer);
  }

  // Returns the labels of the selected orders as one PDF, read from their couriers
  @Post('labels/file')
  @RequirePermission(SITE_ORDERS.view)
  @HttpCode(HttpStatus.OK)
  @ApiGetOrderLabelsFile()
  async getOrderLabelsFile(@Body() dto: PrintOrderLabelsDto, @Res() reply: FastifyReply): Promise<void> {
    this.logger.log(`POST /commerce-api/site/orders/labels/file — ${dto.orderIds.length} orders`);
    const { buffer, filename } = await this.orderShipmentsService.getOrderLabelsFile(dto.orderIds);
    void reply
      .header('Content-Type', 'application/pdf')
      .header('Content-Disposition', `inline; filename="${filename}"`)
      .send(buffer);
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

  // Deletes an open, empty package of the order, restocking or writing off its material
  @Delete(':id/packages/:packageId')
  @RequirePermission(SITE_ORDERS.packages.delete)
  @ApiDeleteOrderPackage()
  deletePackage(
    @Param('id') id: string,
    @Param('packageId') packageId: string,
    @Query() query: RestockQueryDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/site/orders/${id}/packages/${packageId}`);
    return this.ordersGatewayService.deletePackage(id, packageId, query);
  }

  // Takes a material out of a package of the order, restocking or writing it off
  @Delete(':id/packages/:packageId/materials/:materialId')
  @RequirePermission(SITE_ORDERS.packages.delete)
  @ApiRemoveOrderPackageMaterial()
  removePackageMaterial(
    @Param('id') id: string,
    @Param('packageId') packageId: string,
    @Param('materialId') materialId: string,
    @Query() query: RestockQueryDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/site/orders/${id}/packages/${packageId}/materials/${materialId}`);
    return this.ordersGatewayService.removePackageMaterial(id, packageId, materialId, query);
  }

  // Takes packed stock back out of a package of the order
  @Delete(':id/packages/:packageId/items/:packageItemId')
  @RequirePermission(SITE_ORDERS.packages.delete)
  @ApiUnpackOrderPackageItem()
  unpackItem(
    @Param('id') id: string,
    @Param('packageId') packageId: string,
    @Param('packageItemId') packageItemId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/site/orders/${id}/packages/${packageId}/items/${packageItemId}`);
    return this.ordersGatewayService.unpackItem(id, packageId, packageItemId);
  }
}
